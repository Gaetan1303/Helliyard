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
	To       string `json:"to,omitempty"`
}
type View struct {
	kernel.Progress
	Actions  []kernel.Action   `json:"actions"`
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
}

var validID = regexp.MustCompile("^[a-zA-Z0-9_-]{1,64}$")

func (c Command) valid() bool {
	if c.V != 1 || !validID.MatchString(c.ID) || c.Revision < 0 {
		return false
	}
	if c.Type != "travel" {
		return c.To == "" && (c.Type == "snare" || c.Type == "streets" || c.Type == "discover")
	}
	return c.To == kernel.Home || c.To == kernel.Ferry || c.To == kernel.City
}
func replay(commands []Command) (View, error) {
	w := kernel.New()
	seen := map[string]bool{}
	for i, c := range commands {
		if !c.valid() || seen[c.ID] || c.Revision != i {
			return View{}, errors.New("invalid_log")
		}
		seen[c.ID] = true
		var err error
		if c.Type == "travel" {
			err = w.Travel(c.ID, c.To)
		} else {
			err = w.Act(c.Type)
		}
		if err != nil {
			return View{}, err
		}
	}
	return View{V: 1, Revision: len(commands), Progress: w.Progress, Actions: w.Actions(),
		Position: w.Position, Minute: w.Clock.Minute, Visited: w.Visited, Contacts: w.Contacts,
		Choices: w.Choices(), Events: w.Events}, nil
}
func Open(path string) (*Session, error) {
	s := &Session{path: path}
	if _, err := os.Stat(filepath.Dir(path)); errors.Is(err, os.ErrNotExist) {
		return s, nil
	}
	lock, err := s.lock()
	if err != nil {
		return nil, err
	}
	defer lock.Close()
	_, err = s.load()
	if err != nil {
		return nil, err
	}
	return s, nil
}

// The journal is replaced by rename. Keep the lock on a stable sibling inode.
func (s *Session) lock() (*os.File, error) {
	f, err := os.OpenFile(s.path+".lock", os.O_CREATE|os.O_RDWR, 0600)
	if err != nil {
		return nil, err
	}
	if err = exclusive(f); err != nil {
		f.Close()
		return nil, err
	}
	return f, nil
}
func (s *Session) load() ([]Command, error) {
	b, err := os.ReadFile(s.path)
	if errors.Is(err, os.ErrNotExist) {
		return []Command{}, nil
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
	return j.Commands, nil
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
	read := c.Type == "read" && len(keys) == 2
	if !read {
		shape := len(keys) == 4 && keys["to"] == nil
		if c.Type == "travel" {
			shape = len(keys) == 5 && keys["to"] != nil
		}
		if !c.valid() || !shape || keys["id"] == nil || keys["revision"] == nil || string(keys["revision"]) == "null" {
			return View{}, errors.New("bad_request")
		}
	}
	lock, err := s.lock()
	if err != nil {
		return View{}, errors.New("save_failed")
	}
	defer lock.Close()
	cmds, err := s.load()
	if err != nil {
		return View{}, err
	}
	if read {
		return replay(cmds)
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

	return v, nil
}
