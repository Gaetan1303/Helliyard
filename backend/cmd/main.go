package main

import (
	"bufio"
	"encoding/json"
	"flag"
	"helliyard/backend/store"
	"log/slog"
	"os"
)

func main() {
	path := flag.String("save", "journey.save", "local journey journal")
	flag.Parse()
	s, err := store.Open(*path)
	if err != nil {
		slog.Error("cannot open journal", "error", err)
		os.Exit(1)
	}
	scanner := bufio.NewScanner(os.Stdin)
	enc := json.NewEncoder(os.Stdout)
	for scanner.Scan() {
		v, e := s.Handle(scanner.Bytes())
		var out any = v
		if e != nil {
			out = map[string]any{"v": 1, "error": e.Error()}
		}
		if err := enc.Encode(out); err != nil {
			slog.Error("write", "error", err)
			os.Exit(1)
		}
	}
	if err := scanner.Err(); err != nil {
		slog.Error("input", "error", err)
		os.Exit(1)
	}
}
