package kernel

import (
	"errors"
	"fmt"
	"slices"
)

const snareCost = 100
const discoveryMinutes = 25
const dayEnd = 1200
const Home = "helliyard"
const City = "city"
const Ferry = "hameau-des-passeurs"

type Choice struct {
	To      string `json:"to"`
	Minutes int    `json:"minutes"`
}
type Event struct {
	Type   string `json:"type"`
	To     string `json:"to"`
	Minute int    `json:"minute"`
}
type Progress struct {
	Gold          int    `json:"gold"`
	Snare         bool   `json:"snare"`
	District      string `json:"district"`
	Investigation string `json:"investigation"`
}
type Action struct {
	ID      string `json:"id"`
	Label   string `json:"label"`
	Minutes int    `json:"minutes"`
}
type World struct {
	Progress
	Clock    Clock
	Position string
	Visited  []string
	Contacts map[string]string
	Events   []Event
}

func New() World {
	return World{Progress: Progress{Gold: 1000, District: "city-gate", Investigation: "unknown"}, Clock: Clock{Minute: 480}, Position: Home, Visited: []string{Home}, Contacts: map[string]string{}, Events: []Event{}}
}

// These two zero-danger spokes are also the shortest return paths.
func (w World) quote(to string) (int, error) {
	if len(w.Clock.Queue) > 0 {
		return 0, errors.New("busy")
	}
	if to == w.Position {
		return 0, errors.New("Vous êtes déjà sur place.")
	}
	stop := to
	if to == Home {
		stop = w.Position
	} else if w.Position != Home {
		return 0, errors.New("unsupported_route")
	}
	cost := 0
	switch stop {
	case City:
		cost = 45
	case Ferry:
		cost = 60
	default:
		return 0, errors.New("unsupported_route")
	}
	reserve := cost
	if to == Home {
		reserve = 0
	}
	if w.Clock.Minute+cost+reserve > dayEnd {
		return 0, errors.New("Temps insuffisant pour rentrer avant la nuit.")
	}
	return cost, nil
}
func (w World) Choices() []Choice {
	out := []Choice{}
	for _, to := range []string{Home, City, Ferry} {
		if cost, err := w.quote(to); err == nil {
			out = append(out, Choice{to, cost})
		}
	}
	return out
}
func (w *World) Travel(id, to string) error {
	cost, err := w.quote(to)
	if err != nil {
		return err
	}
	if err = w.Clock.Schedule(id, cost); err != nil {
		return err
	}
	if _, err = w.Clock.Advance(w.Clock.Minute + cost); err != nil {
		return err
	}
	w.Position = to
	w.District = "city-gate"
	if !slices.Contains(w.Visited, to) {
		w.Visited = append(w.Visited, to)
	}
	switch to {
	case City:
		w.Contacts["kaede"] = "city-gate"
		w.Contacts["olivier"] = "city-gate"
	case Ferry:
		w.Contacts["villagere-ferry"] = Ferry
	}
	w.Events = append(w.Events, Event{"arrival", to, w.Clock.Minute})
	return nil
}

func (w World) Actions() []Action {
	out := []Action{}
	if len(w.Clock.Queue) > 0 {
		return out
	}
	switch w.Position {
	case Home:
		if !w.Snare && w.Gold >= snareCost {
			out = append(out, Action{"snare", fmt.Sprintf("Poser un collet au 3e étage · %d or", snareCost), 0})
		}
	case City:
		if w.District != "city-streets" {
			out = append(out, Action{"streets", "Explorer les rues basses", 0})
		} else if back, err := w.quote(Home); err == nil && w.Investigation == "unknown" && w.Clock.Minute+discoveryMinutes+back <= dayEnd {
			out = append(out, Action{"discover", "Vérifier la rumeur de Pierre-Muette", discoveryMinutes})
		}
	}
	return out
}
func (w *World) Act(id string) error {
	for _, a := range w.Actions() {
		if a.ID != id {
			continue
		}
		switch id {
		case "snare":
			w.Gold -= snareCost
			w.Snare = true
		case "streets":
			w.District = "city-streets"
			w.Contacts["ino"] = w.District
		case "discover":
			w.Investigation = "discovered"
		}
		w.Clock.Minute += a.Minutes
		w.Events = append(w.Events, Event{id, w.Position, w.Clock.Minute})
		return nil
	}
	return errors.New("unavailable")
}
