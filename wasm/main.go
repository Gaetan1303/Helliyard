// Command preview computes an isolated itinerary. It never writes a save.
package main

import (
	"encoding/json"
	"helliyard/backend/kernel"
	"os"
	"strconv"
)

type request struct {
	V            int      `json:"v"`
	Destinations []string `json:"destinations"`
}
type result struct {
	V      int            `json:"v"`
	Events []kernel.Event `json:"events"`
	Error  string         `json:"error,omitempty"`
}

func preview(arg string) result {
	var r request
	if json.Unmarshal([]byte(arg), &r) != nil || r.V != 1 || r.Destinations == nil {
		return result{1, []kernel.Event{}, "bad_request"}
	}
	w := kernel.New()
	for i, to := range r.Destinations {
		if err := w.Travel(strconv.Itoa(i), to); err != nil {
			return result{1, w.Events, err.Error()}
		}
	}
	return result{1, w.Events, ""}
}
func main() {
	arg := ""
	if len(os.Args) == 2 {
		arg = os.Args[1]
	}
	if err := json.NewEncoder(os.Stdout).Encode(preview(arg)); err != nil {
		os.Exit(1)
	}
}
