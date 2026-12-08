import { describe, expect, it } from "vitest";
import { messageFor, parseEvent } from "@/lib/pushMessages";

const LAN = "11111111-1111-1111-1111-111111111111";
const HUY = "22222222-2222-2222-2222-222222222222";

describe("push messages", () => {
  const sep = parseEvent({ kind: "separation", userId: LAN, name: "Lan", distance: "170 m", stop: "Bến Bạch Đằng" })!;

  it("tells the rest of the group who drifted away, in each member's language", () => {
    expect(messageFor(sep, { user_id: HUY, lang: "vi" })).toEqual({ title: "Có người tách nhóm", body: "Lan đang cách nhóm 170 m" });
    expect(messageFor(sep, { user_id: HUY, lang: "en" })).toEqual({ title: "Someone drifted away", body: "Lan is 170 m from the group" });
  });

  it("tells the person who drifted away where to go back to", () => {
    expect(messageFor(sep, { user_id: LAN, lang: "vi" })).toEqual({ title: "Bạn đang xa nhóm", body: "Quay về Bến Bạch Đằng" });
  });

  it("words call-backs and roll calls", () => {
    expect(messageFor(parseEvent({ kind: "nudge", to: LAN, from: "Huy" })!, { user_id: LAN, lang: "en" }).body).toBe("Huy is calling you back");
    expect(messageFor(parseEvent({ kind: "rollcall", by: "Huy" })!, { user_id: LAN, lang: "vi" }).body).toBe("Huy bắt đầu điểm danh");
  });

  it("rejects malformed events and trims long names", () => {
    expect(parseEvent({ kind: "nudge", to: "not-a-uuid" })).toBeNull();
    expect(parseEvent({ kind: "boom" })).toBeNull();
    expect(parseEvent(null)).toBeNull();
    const long = parseEvent({ kind: "rollcall", by: "x".repeat(500) });
    expect(long && long.kind === "rollcall" && long.by.length).toBe(40);
  });
});
