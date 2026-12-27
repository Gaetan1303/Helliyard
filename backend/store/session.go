package store

import (
	"bytes"
	"encoding/json"
	"errors"
	"helliyard/backend/kernel"
	"io"
	"os"
	"path/filepath"
	"regexp"
)

type Command struct {
	V        int    `json:"v"`
	Type     string `json:"type"`
	ID       string `json:"id"`
	Revision int    `json:"revision"`
	To       string `json:"to"`
}
type View struct {
	V        int               `json:"v"`
	Revision int               `json:"revision"`
	Position string            `json:"position"`
	Minute   int               `json:"minute"`
	Visited  []string          `json:"visited"`
	Contacts map[string]string `json:"contacts"`
	Choices  []kernel.Choice   `json:"choices"`
	Events   []kernel.Event    `json:"events"`
}
type journal struct {
	Schema   int
	Rules    string
	Commands []Command
	Events   []kernel.Event
}

const rules = "surface-1"

type Session struct {
	path string
	log  journal
}

var validID = regexp.MustCompile("^[a-zA-Z0-9_-]{1,64}$")

func (c Command) valid() bool {
	return c.V == 1 && c.Type == "travel" && validID.MatchString(c.ID) && c.Revision >= 0 && (c.To == kernel.Home || c.To == kernel.Ferry || c.To == kernel.City)
}
func replay(commands []Command) (View, error) {
	w := kernel.New()
	seen := map[string]bool{}
	for i, c := range commands {
		if !c.valid() || seen[c.ID] || c.Revision != i {
			return View{}, errors.New("invalid_log")
		}
		seen[c.ID] = true
		if err := w.Travel(c.ID, c.To); err != nil {
			return View{}, err
		}
	}
	return View{1, len(commands), w.Position, w.Clock.Minute, w.Visited, w.Contacts, w.Choices(), w.Events}, nil
}
func Open(path string) (*Session, error) {
	s := &Session{path: path, log: journal{1, rules, []Command{}, []kernel.Event{}}}
	b, err := os.ReadFile(path)
	if errors.Is(err, os.ErrNotExist) {
		return s, nil
	}
	if err != nil {
		return nil, err
	}
	var j journal
	if json.Unmarshal(b, &j) != nil || j.Schema != 1 || j.Rules != rules || j.Commands == nil || j.Events == nil {
		return nil, errors.New("invalid_save")
	}
	v, err := replay(j.Commands)
	if err != nil || len(v.Events) != len(j.Events) {
		return nil, errors.New("invalid_history")
	}
	for i, e := range v.Events {
		if e != j.Events[i] {
			return nil, errors.New("invalid_event")
		}
	}
	s.log = j
	return s, nil
}
func persist(path string, j journal) error {
	f, err := os.CreateTemp(filepath.Dir(path), ".journey-*")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	err = json.NewEncoder(f).Encode(j)
	if err == nil {
		err = f.Sync()
	}
	closeErr := f.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	return os.Rename(f.Name(), path)
}
func (s *Session) Handle(line []byte) (View, error) {
	var c Command
	d := json.NewDecoder(bytes.NewReader(line))
	d.DisallowUnknownFields()
	if d.Decode(&c) != nil || d.Decode(&struct{}{}) != io.EOF || c.V != 1 {
		return View{}, errors.New("bad_request")
	}
	var keys map[string]json.RawMessage
	if json.Unmarshal(line, &keys) != nil {
		return View{}, errors.New("bad_request")
	}
	for _, key := range []string{"v", "type"} {
		if keys[key] == nil {
			return View{}, errors.New("bad_request")
		}
	}
	cmds := s.log.Commands
	if c.Type == "read" && len(keys) == 2 {
		return replay(cmds)
	}
	if !c.valid() || len(keys) != 5 || keys["id"] == nil || keys["to"] == nil || keys["revision"] == nil || string(keys["revision"]) == "null" {
		return View{}, errors.New("bad_request")
	}
	for i, prev := range cmds {
		if prev.ID == c.ID {
			if c == prev {
				return replay(cmds[:i+1])
			}
			return View{}, errors.New("id_conflict")
		}
	}
	if c.Revision != len(cmds) {
		return View{}, errors.New("stale_revision")
	}
	next := append(cmds[:len(cmds):len(cmds)], c)
	v, err := replay(next)
	if err != nil {
		return View{}, err
	}
	j := journal{1, rules, next, v.Events}
	if persist(s.path, j) != nil {
		return View{}, errors.New("save_failed")
	}
	s.log = j
	return v, nil
}
