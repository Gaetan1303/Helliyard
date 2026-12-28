package store

import (
	"bytes"

	"os"
	"path/filepath"
	"reflect"
	"testing"
)

func TestCommit(t *testing.T) {
	p := filepath.Join(t.TempDir(), "test.save")
	s, err := Open(p)
	if err != nil {
		t.Fatal(err)
	}
	a := []byte(`{"v":1,"id":"a","type":"travel","revision":0,"to":"city"}`)
	first, err := s.Handle(a)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = s.Handle([]byte(`{"v":1,"id":"b","type":"travel","revision":1,"to":"helliyard"}`)); err != nil {
		t.Fatal(err)
	}
	s, err = Open(p)
	if err != nil {
		t.Fatal(err)
	}
	again, err := s.Handle(a)
	if err != nil || !reflect.DeepEqual(first, again) {
		t.Fatal(again, err)
	}
	for _, bad := range []string{`{"v":1,"id":"a","type":"travel","revision":2,"to":"city"}`, `{"v":1,"id":"c","type":"travel","revision":0,"to":"city"}`, `{"v":1,"type":"read","extra":0}`} {
		if _, err = s.Handle([]byte(bad)); err == nil {
			t.Fatal(bad)
		}
	}
	v, err := s.Handle([]byte(`{"v":1,"type":"read"}`))
	if err != nil || v.Revision != 2 || v.Minute != 570 {
		t.Fatal(v, err)
	}
	if os.WriteFile(p, []byte("{"), 0600) != nil {
		t.Fatal("write")
	}
	if _, err = Open(p); err == nil {
		t.Fatal("truncated save accepted")
	}
}
func TestRejectTamperedJournal(t *testing.T) {
	p := filepath.Join(t.TempDir(), "state")
	s, err := Open(p)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = s.Handle([]byte(`{"v":1,"id":"a","type":"travel","revision":0,"to":"city"}`)); err != nil {
		t.Fatal(err)
	}
	good, err := os.ReadFile(p)
	if err != nil {
		t.Fatal(err)
	}
	for _, pair := range [][2]string{{"surface-1", "unknown"}, {"525", "526"}, {`"Schema":1`, `"Schema":2`}} {
		b := bytes.Replace(good, []byte(pair[0]), []byte(pair[1]), 1)
		if err = os.WriteFile(p, b, 0600); err != nil {
			t.Fatal(err)
		}
		if _, err = Open(p); err == nil {
			t.Fatal("accepted", pair)
		}
		after, err := os.ReadFile(p)
		if err != nil || !bytes.Equal(b, after) {
			t.Fatal("changed invalid save")
		}
	}
}
func TestRollback(t *testing.T) {
	s, err := Open(filepath.Join(t.TempDir(), "missing", "x"))
	if err != nil {
		t.Fatal(err)
	}

	if _, err = s.Handle([]byte(`{"v":1,"id":"a","type":"travel","revision":0,"to":"city"}`)); err == nil || err.Error() != "save_failed" {
		t.Fatal("write failure")
	}
}

func TestTwoSessions(t *testing.T) {
	path := filepath.Join(t.TempDir(), "journey.save")
	start := make(chan struct{})
	result := make(chan error, 2)
	sessions := []*Session{}
	for _, to := range []string{"city", "hameau-des-passeurs"} {
		s, err := Open(path)
		if err != nil {
			t.Fatal(err)
		}
		sessions = append(sessions, s)
		go func() {
			<-start
			_, err := s.Handle([]byte(`{"v":1,"id":"` + to + `","type":"travel","revision":0,"to":"` + to + `"}`))
			result <- err
		}()
	}
	close(start)
	a, b := <-result, <-result
	if b == nil {
		a, b = b, a
	}
	if a != nil || b == nil || b.Error() != "stale_revision" {
		t.Fatal(a, b)
	}
	for _, s := range sessions {
		v, err := s.Handle([]byte(`{"v":1,"type":"read"}`))
		if err != nil || v.Revision != 1 || len(v.Events) != 1 {
			t.Fatal(v, err)
		}
	}
}
