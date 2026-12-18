import { describe, expect, it } from "vitest";
import { selectBestVideoCandidate } from "../videoRanker";

describe("videoRanker (F-02)", () => {
  it("prefers exact exercise title overlap over unrelated reputable-channel clickbait", () => {
    const picked = selectBestVideoCandidate("Overhead Triceps Stretch", [
      {
        id: { videoId: "bad1" },
        snippet: {
          title: "Fixing Jeff Nippard's Overhead Tricep Extension",
          channelTitle: "Renaissance Periodization",
        },
      },
      {
        id: { videoId: "good1" },
        snippet: {
          title: "How To Do Overhead Triceps Stretch (Proper Form)",
          channelTitle: "Mobility Coach",
        },
      },
    ]);
    expect(picked?.id?.videoId).toBe("good1");
  });

  it("uses reputable channels only as a tie-breaker when titles match equally", () => {
    const picked = selectBestVideoCandidate("Barbell Romanian Deadlift", [
      {
        id: { videoId: "a" },
        snippet: {
          title: "Barbell Romanian Deadlift Tutorial",
          channelTitle: "Unknown Fitness",
        },
      },
      {
        id: { videoId: "b" },
        snippet: {
          title: "Barbell Romanian Deadlift Tutorial",
          channelTitle: "Alan Thrall",
        },
      },
    ]);
    expect(picked?.id?.videoId).toBe("b");
  });

  it("returns null below match threshold so API falls back to search link", () => {
    const picked = selectBestVideoCandidate("Cable Reverse One Arm Curl", [
      {
        id: { videoId: "clickbait" },
        snippet: {
          title: "99% Make This Technique Mistake",
          channelTitle: "Jeff Nippard",
        },
      },
    ]);
    expect(picked).toBeNull();
  });
});
