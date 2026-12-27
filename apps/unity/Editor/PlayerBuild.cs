using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEditor.Build.Reporting;
using UnityEngine;
using System.IO;

public static class PlayerBuild
{
    public static void Build()
    {
        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene);
        var camera = new GameObject("Camera").AddComponent<Camera>();
        camera.clearFlags = CameraClearFlags.SolidColor;
        camera.backgroundColor = new Color(.07f, .09f, .12f);
        new GameObject("Surface").AddComponent<Surface>();
        const string path = "Assets/Surface.unity";
        if (!EditorSceneManager.SaveScene(scene, path)) throw new IOException(path);
        PlayerSettings.fullScreenMode = FullScreenMode.Windowed;
        PlayerSettings.defaultScreenWidth = 720;
        PlayerSettings.defaultScreenHeight = 440;
        var report = BuildPipeline.BuildPlayer(new[] {path}, "../dist/Player/Surface.exe",
            BuildTarget.StandaloneWindows64, BuildOptions.None);
        if (report.summary.result != BuildResult.Succeeded) throw new IOException("Player build failed");
    }
}
