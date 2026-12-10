namespace MCCTraining.Api.Services;

/// <summary>Merging of watched time ranges, stored as [[startSecond, endSecond], ...].</summary>
public static class WatchedRanges
{
    public static int[][] Merge(IEnumerable<int[]> ranges, int duration)
    {
        var result = new List<int[]>();
        foreach (var r in ranges.Where(r => r is { Length: 2 })
                     .Select(r => new[] { Math.Clamp(r[0], 0, duration), Math.Clamp(r[1], 0, duration) })
                     .Where(r => r[1] > r[0]).OrderBy(r => r[0]))
        {
            if (result.Count > 0 && r[0] <= result[^1][1]) result[^1][1] = Math.Max(result[^1][1], r[1]);
            else result.Add(r);
        }
        return result.ToArray();
    }

    public static int Total(int[][] ranges) => ranges.Sum(r => r[1] - r[0]);

    /// <summary>
    /// Adds reported ranges, accepting at most <paramref name="budget"/> newly watched seconds,
    /// so a client cannot claim more viewing than the elapsed time allows.
    /// </summary>
    public static int[][] Add(int[][] existing, IEnumerable<int[]> reported, int duration, int budget)
    {
        var current = Merge(existing, duration);
        foreach (var range in Merge(reported, duration))
        {
            // Walk the gaps of the reported range that have not been watched yet.
            var cursor = range[0];
            var overlaps = current.Where(s => s[1] > range[0] && s[0] < range[1]).Append([range[1], range[1]]).ToList();
            foreach (var seen in overlaps)
            {
                var take = Math.Min(Math.Max(0, Math.Min(seen[0], range[1]) - cursor), budget);
                if (take > 0)
                {
                    current = Merge(current.Append([cursor, cursor + take]), duration);
                    budget -= take;
                }
                cursor = Math.Max(cursor, seen[1]);
            }
        }
        return current;
    }
}
