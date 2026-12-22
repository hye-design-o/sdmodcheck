using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using StardewModdingAPI;
using StardewModdingAPI.Events;
using StardewValley;
using StardewValley.GameData.Crops;
using StardewValley.GameData.Machines;
using StardewValley.GameData.Objects;
using StardewValley.TerrainFeatures;
using SObject = StardewValley.Object;

namespace ModGardenBridge;

/// <summary>Exports a snapshot; doesn't modify the save, items, or game assets.</summary>
public sealed class ModEntry : Mod
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = true,
        IncludeFields = true,
        Converters = { new JsonStringEnumConverter() }
    };
    private bool pendingExport;

    public override void Entry(IModHelper helper)
    {
        // Queue until the next update so other day-start handlers can finish.
        helper.Events.GameLoop.SaveLoaded += (_, _) => pendingExport = true;
        helper.Events.GameLoop.DayStarted += (_, _) => pendingExport = true;
        helper.Events.GameLoop.ReturnedToTitle += (_, _) => pendingExport = false;
        helper.Events.GameLoop.UpdateTicked += OnUpdateTicked;
        helper.ConsoleCommands.Add("modgarden_export", "현재 농장 정보를 다시 저장해요.", (_, _) =>
        {
            if (!Context.IsWorldReady)
                Monitor.Log("농장을 불러온 뒤 다시 실행해 주세요.", LogLevel.Info);
            else
                pendingExport = true;
        });
    }

    private void OnUpdateTicked(object? sender, UpdateTickedEventArgs e)
    {
        if (!pendingExport || !Context.IsWorldReady)
            return;
        pendingExport = false;
        // A farmhand cannot inspect all locations. Don't export a misleading total.
        if (!Context.IsMainPlayer)
        {
            Monitor.Log("농장 전체 정보는 호스트가 저장할 수 있어요.", LogLevel.Info);
            return;
        }
        try
        {
            object snapshot = Capture();
            string json = JsonSerializer.Serialize(snapshot, JsonOptions);
            string directory = Path.Combine(Helper.DirectoryPath, "exports");
            Directory.CreateDirectory(directory);
            string farmId = Game1.uniqueIDForThisGame.ToString(CultureInfo.InvariantCulture);
            string path = Path.Combine(directory, $"farm-{farmId}.modgarden-farm.json");
            string temporary = path + ".tmp";
            try
            {
                File.WriteAllText(temporary, json, new UTF8Encoding(false));
                // Same-directory replacement: readers see either the old or the new snapshot.
                File.Move(temporary, path, overwrite: true);
            }
            finally
            {
                if (File.Exists(temporary))
                    File.Delete(temporary);
            }
            Monitor.Log("농장 정보를 exports 폴더에 저장했어요.", LogLevel.Info);
        }
        catch (Exception ex)
        {
            Monitor.Log("농장 정보를 저장하지 못했어요. 기존 파일은 그대로 유지해요.", LogLevel.Warn);
            Monitor.Log(ex.ToString(), LogLevel.Trace);
        }
    }

    private object Capture()
    {
        var cropData = Helper.GameContent.Load<Dictionary<string, CropData>>("Data/Crops");
        var objectData = Helper.GameContent.Load<Dictionary<string, ObjectData>>("Data/Objects");
        var machineData = Helper.GameContent.Load<Dictionary<string, MachineData>>("Data/Machines");
        var plots = new List<object>();
        var machines = new List<object>();
        var locations = new List<string>();

        Utility.ForAllLocations(location =>
        {
            string locationId = location.NameOrUniqueName;
            locations.Add(locationId);
            foreach (var pair in location.terrainFeatures.Pairs)
            {
                if (pair.Value is not HoeDirt soil)
                    continue;
                Crop? crop = soil.crop;
                plots.Add(new
                {
                    locationId,
                    x = (int)pair.Key.X,
                    y = (int)pair.Key.Y,
                    fertilizerId = soil.fertilizer.Value,
                    watered = soil.state.Value == HoeDirt.watered,
                    crop = crop is null ? null : new
                    {
                        harvestItemId = crop.indexOfHarvest.Value,
                        currentPhase = crop.currentPhase.Value,
                        dayOfCurrentPhase = crop.dayOfCurrentPhase.Value,
                        phaseDays = crop.phaseDays.ToArray(),
                        fullyGrown = crop.fullyGrown.Value,
                        dead = crop.dead.Value
                    }
                });
            }
            foreach (var pair in location.objects.Pairs)
            {
                SObject item = pair.Value;
                // Includes empty data-driven machines; retain runtime machine subclasses too.
                if (!machineData.ContainsKey(item.QualifiedItemId) &&
                    item.QualifiedItemId is not ("(BC)12" or "(BC)163") &&
                    !(item.bigCraftable.Value && item.heldObject.Value is not null))
                    continue;
                machines.Add(new
                {
                    locationId,
                    x = (int)pair.Key.X,
                    y = (int)pair.Key.Y,
                    itemId = item.QualifiedItemId,
                    name = item.DisplayName,
                    minutesUntilReady = item.MinutesUntilReady,
                    readyForHarvest = item.readyForHarvest.Value,
                    output = item.heldObject.Value is { } output ? DescribeItem(output) : null,
                    // Cask aging needs a separate model; minutes alone aren't an aging estimate.
                    agingStateSupported = item.QualifiedItemId != "(BC)163"
                });
            }
            return true;
        });

        return new
        {
            format = "mod-garden-farm",
            version = 1,
            exportedAt = DateTimeOffset.UtcNow.ToString("O"),
            bridgeVersion = ModManifest.Version.ToString(),
            gameVersion = Game1.version,
            smapiVersion = Constants.ApiVersion.ToString(),
            farmId = Game1.uniqueIDForThisGame.ToString(CultureInfo.InvariantCulture),
            date = new { year = Game1.year, season = Game1.currentSeason, day = Game1.dayOfMonth, time = Game1.timeOfDay },
            farmer = new
            {
                money = Game1.player.Money,
                farmingLevel = Game1.player.FarmingLevel,
                professionIds = Game1.player.professions.ToArray(),
                inventory = Game1.player.Items.OfType<SObject>().Select(DescribeItem).ToArray()
            },
            mods = Helper.ModRegistry.GetAll().Select(mod => new
            {
                id = mod.Manifest.UniqueID,
                name = mod.Manifest.Name,
                version = mod.Manifest.Version.ToString()
            }).ToArray(),
            locations,
            plots,
            machines,
            crops = cropData.Select(pair => new
            {
                seedItemId = pair.Key,
                harvestItemId = pair.Value.HarvestItemId,
                seasons = pair.Value.Seasons.Select(season => season.ToString().ToLowerInvariant()).ToArray(),
                daysInPhase = pair.Value.DaysInPhase,
                regrowDays = pair.Value.RegrowDays,
                harvestMinStack = pair.Value.HarvestMinStack,
                harvestMaxStack = pair.Value.HarvestMaxStack,
                extraHarvestChance = pair.Value.ExtraHarvestChance,
                harvestMaxIncreasePerFarmingLevel = pair.Value.HarvestMaxIncreasePerFarmingLevel
            }).ToArray(),
            machineData,
            machineNames = machineData.Keys.ToDictionary(id => id, id => ItemRegistry.GetData(id)?.DisplayName ?? id),
            items = objectData.Select(pair => new
            {
                itemId = "(O)" + pair.Key,
                name = ItemRegistry.GetData("(O)" + pair.Key)?.DisplayName ?? pair.Value.Name,
                basePrice = pair.Value.Price,
                category = pair.Value.Category,
                contextTags = ItemRegistry.Create("(O)" + pair.Key).GetContextTags().ToArray(),
                icon = CaptureIcon("(O)" + pair.Key)
            }).ToArray(),
            coverage = new
            {
                playerScope = "host",
                inventoryScope = "host-backpack-objects-only",
                cropScope = "location-terrain-features",
                priceScope = "data-objects-base-price",
                recommendationsReady = false,
                unsupported = new[] {
                    "chest-inventories", "garden-pots", "seed-shop-prices-and-availability",
                    "conditional-machine-rules-and-dynamic-overrides", "cask-aging-progress",
                    "active-buffs-and-price-overrides", "available-untilled-land", "crop-source-mod-attribution"
                }
            }
        };
    }

    // Copy only a small item sprite; exported icons remain local to the snapshot.
    private static string? CaptureIcon(string id)
    {
        try
        {
            var data = ItemRegistry.GetData(id);
            if (data is null) return null;
            var rect = data.GetSourceRect();
            if (rect.Width < 1 || rect.Height < 1 || rect.Width > 128 || rect.Height > 128) return null;
            Color[] pixels = new Color[rect.Width * rect.Height];
            data.GetTexture().GetData(0, rect, pixels, 0, pixels.Length);
            using var texture = new Texture2D(Game1.graphics.GraphicsDevice, rect.Width, rect.Height);
            texture.SetData(pixels);
            using var stream = new MemoryStream();
            texture.SaveAsPng(stream, rect.Width, rect.Height);
            return "data:image/png;base64," + Convert.ToBase64String(stream.ToArray());
        }
        catch { return null; }
    }

    private static object DescribeItem(SObject item) => new
    {
        itemId = item.QualifiedItemId,
        name = item.DisplayName,
        stack = item.Stack,
        quality = item.Quality,
        preservedParentSheetIndex = item.preservedParentSheetIndex.Value
    };
}
