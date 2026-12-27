using System;
using System.Text.Json;

var view = JsonSerializer.Deserialize<Projection>(Console.ReadLine(), new JsonSerializerOptions { IncludeFields = true });
if (!view.CanReplace(-1) || view.CanReplace(view.revision) || view.Caption() != "city   08:45")
    throw new Exception("Invalid projection");
view.v++;
if (view.CanReplace(-1)) throw new Exception("Unexpected schema");
Console.WriteLine("Projection OK");
