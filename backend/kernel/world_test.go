package kernel

import (
	_ "embed"
	"encoding/json"
	"maps"
	"slices"
	"testing"
)

//go:embed oracle.json
var oracle []byte

func TestHistorical(t *testing.T) {
	var data struct {
		Vectors []struct {
			From, To, Position, Error string
			Minute, End               int
			Visited                   []string
			Contacts                  map[string]string
		}
		Random []float64
	}
	if err := json.Unmarshal(oracle, &data); err != nil || len(data.Vectors) != 9 || len(data.Random) != 8 {
		t.Fatal("bad fixture", err)
	}
	for _, v := range data.Vectors {
		w := New()
		if v.From != Home {
			if err := w.Travel("start", v.From); err != nil {
				t.Fatal(err)
			}
		}
		w.Clock.Minute = v.Minute
		msg := ""
		if err := w.Travel("go", v.To); err != nil {
			msg = err.Error()
		}
		if msg != v.Error || w.Position != v.Position || w.Clock.Minute != v.End || !maps.Equal(w.Contacts, v.Contacts) || !slices.Equal(w.Visited, v.Visited) {
			t.Fatalf("%+v => %+v %s", v, w, msg)
		}
	}
	rng := Seed(0x63697479)
	for _, want := range data.Random {
		if got := rng.Next(); got != want {
			t.Fatal(got, want)
		}
	}
}
func TestResume(t *testing.T) {
	c := Clock{}
	for _, id := range []string{"c", "a", "b"} {
		if c.Schedule(id, 10) != nil {
			t.Fatal(id)
		}
	}
	if c.Schedule("a", 2) == nil || c.Pause("c", true) != nil {
		t.Fatal(c)
	}
	b, err := json.Marshal(c)
	if err != nil {
		t.Fatal(err)
	}
	var restored Clock
	if json.Unmarshal(b, &restored) != nil {
		t.Fatal("restore")
	}
	done, err := restored.Advance(11)
	if err != nil || len(done) != 2 || done[0].ID != "a" || done[1].ID != "b" {
		t.Fatal(done)
	}
	if restored.Pause("c", false) != nil {
		t.Fatal("resume")
	}
	done, err = restored.Advance(21)
	if err != nil || len(done) != 1 || done[0].ID != "c" {
		t.Fatal(done)
	}
	if _, err = restored.Advance(20); err == nil {
		t.Fatal("reversal")
	}
}

func TestOperationBlocksChoices(t *testing.T) {
	w := New()
	if err := w.Clock.Schedule("ritual", 10); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 2; i++ {
		if len(w.Choices()) != 0 || len(w.Actions()) != 0 {
			t.Fatal("busy choices")
		}
		if err := w.Travel("a", City); err == nil || err.Error() != "busy" || w.Clock.Minute != 480 {
			t.Fatal(w, err)
		}
		if i == 0 {
			if err := w.Clock.Pause("ritual", true); err != nil {
				t.Fatal(err)
			}
		}
	}
}
func TestDiscoveryReservesReturn(t *testing.T) {
	for _, minute := range []int{1130, 1131} {
		w := New()
		if w.Act("discover") == nil || w.Travel("a", City) != nil || w.Act("discover") == nil || w.Act("streets") != nil {
			t.Fatal(w)
		}
		w.Clock.Minute = minute
		err := w.Act("discover")
		if (err == nil) != (minute == 1130) || w.Act("discover") == nil || w.Travel("b", Home) != nil {
			t.Fatal(w, err)
		}
		if minute == 1130 && w.Clock.Minute != 1200 {
			t.Fatal(w)
		}
	}
}
