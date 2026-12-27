package kernel

import (
	"errors"
	"slices"
)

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
type World struct {
	Clock    Clock
	Position string
	Visited  []string
	Contacts map[string]string
	Events   []Event
}

func New() World {
	return World{Clock: Clock{Minute: 480}, Position: Home, Visited: []string{Home}, Contacts: map[string]string{}, Events: []Event{}}
}

// These two zero-danger spokes are also the shortest return paths.
func (w World) quote(to string) (int, error) {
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
	if w.Clock.Minute+cost+reserve > 1200 {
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
	// v1 only resolves a single synchronous travel, never consume unrelated timers.
	if len(w.Clock.Queue) > 0 {
		return errors.New("busy")
	}
	if err = w.Clock.Schedule(id, cost); err != nil {
		return err
	}
	if _, err = w.Clock.Advance(w.Clock.Minute + cost); err != nil {
		return err
	}
	w.Position = to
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
