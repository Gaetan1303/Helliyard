using System;

[Serializable]
public class Projection
{
    public int v;
    public int revision;
    public int minute;
    public string position;

    public bool CanReplace(int previous)
    {
        return v == 1 && revision >= 0 && revision > previous &&
            !string.IsNullOrEmpty(position) && minute >= 0 && minute < 1440;
    }

    public string Caption() => $"{position}   {minute / 60:00}:{minute % 60:00}";
}
