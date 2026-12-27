using System;
using System.IO;
using UnityEngine;

public sealed class Surface : MonoBehaviour
{
    string folder;
    Projection current;
    float next;
    void Start()
    {
        var args = Environment.GetCommandLineArgs();
        int i = Array.IndexOf(args, "--bridge");
        if (i < 0 || i + 1 >= args.Length) { Application.Quit(2); return; }
        folder = args[i + 1];
        Application.runInBackground = true;
        Application.targetFrameRate = 30;
    }

    void Update()
    {
        if (folder == null || Time.unscaledTime < next) return;
        next = Time.unscaledTime + 0.1f;
        if (File.Exists(Path.Combine(folder, "stop"))) { Application.Quit(); return; }
        try
        {
            string path = Path.Combine(folder, "state.json");
            if (!File.Exists(path)) return;
            var incoming = JsonUtility.FromJson<Projection>(File.ReadAllText(path));
            if (incoming == null || !incoming.CanReplace(current?.revision ?? -1)) return;
            File.WriteAllText(Path.Combine(folder, "ack"), incoming.revision.ToString());
            current = incoming;
        }
        catch (IOException) { /* retry on next sample */ }
        catch (ArgumentException e) { Debug.LogWarning(e.Message); }
    }

    void OnGUI()
    {
        var style = new GUIStyle(GUI.skin.label);
        style.alignment = TextAnchor.MiddleCenter;
        style.fontSize = 32;
        GUI.Label(new Rect(0, 0, Screen.width, Screen.height), current?.Caption() ?? "HELLiYARD", style);
    }
}
