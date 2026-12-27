package kernel

import (
	"errors"
	"math/bits"
	"slices"
)

type Operation struct {
	ID        string
	Due       int
	Remaining int
	Paused    bool
}
type Clock struct {
	Minute int
	Queue  []Operation
}

func (c *Clock) Schedule(id string, delay int) error {
	if id == "" || delay < 0 || delay > int(^uint(0)>>1)-c.Minute {
		return errors.New("invalid deadline")
	}
	for _, p := range c.Queue {
		if p.ID == id {
			return errors.New("duplicate operation")
		}
	}
	c.Queue = append(c.Queue, Operation{ID: id, Due: c.Minute + delay})
	return nil
}
func (c *Clock) Pause(id string, pause bool) error {
	for i := range c.Queue {
		p := &c.Queue[i]
		if p.ID != id || p.Paused == pause {
			continue
		}
		if pause {
			p.Remaining = p.Due - c.Minute
		} else {
			if p.Remaining > int(^uint(0)>>1)-c.Minute {
				return errors.New("deadline overflow")
			}
			p.Due = c.Minute + p.Remaining
			p.Remaining = 0
		}
		p.Paused = pause
		return nil
	}
	return errors.New("invalid operation state")
}
func (c *Clock) Advance(target int) ([]Operation, error) {
	if target < c.Minute {
		return nil, errors.New("clock reversal")
	}
	c.Minute = target
	var done, waiting []Operation
	for _, p := range c.Queue {
		if !p.Paused && p.Due <= target {
			done = append(done, p)
		} else {
			waiting = append(waiting, p)
		}
	}
	slices.SortStableFunc(done, func(a, b Operation) int { return a.Due - b.Due })
	c.Queue = waiting
	return done, nil
}

// Mirrors packages/sim/src/rng/seeded.ts including unsigned wraparound.
type Random [4]uint32

func Seed(x uint32) (s Random) {
	for i := range s {
		x += 0x9e3779b9
		y := x
		y = (y ^ (y >> 16)) * 0x85ebca6b
		y = (y ^ (y >> 13)) * 0xc2b2ae35
		s[i] = y ^ (y >> 16)
	}
	return
}
func (s *Random) Next() float64 {
	n := bits.RotateLeft32(s[1]*5, 7) * 9
	t := s[1] << 9
	s[2] ^= s[0]
	s[3] ^= s[1]
	s[1] ^= s[2]
	s[0] ^= s[3]
	s[2] ^= t
	s[3] = bits.RotateLeft32(s[3], 11)
	return float64(n) / 4294967296
}
