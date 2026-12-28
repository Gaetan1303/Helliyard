using System;

[Serializable]
public class Projection
{
    public int v;
    public int revision;
    public int minute;
    public string position;
    public string[] visited;
    public string error;

    public bool CanReplace(int previous)
    {
        return v == 1 && revision >= 0 && revision > previous &&
            string.IsNullOrEmpty(error) && visited != null && Array.IndexOf(visited, position) >= 0 &&
            (position == "city" || position == "helliyard" || position == "hameau-des-passeurs") &&
            minute >= 480 && minute < 1440;
    }

    public string Caption() => $"{position}   {minute / 60:00}:{minute % 60:00}";
}
