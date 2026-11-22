import { describe, it, expect, vi, beforeEach } from "vitest";

const findSafeUserById = vi.fn();
const canUsersMessage = vi.fn();
const createMessage = vi.fn();
const publish = vi.fn();

vi.mock("@/lib/db/repository", () => ({
  repository: {
    findSafeUserById: (id: string) => findSafeUserById(id),
    canUsersMessage: (sender: unknown, receiverId: string) =>
      canUsersMessage(sender, receiverId),
    createMessage: (input: unknown) => createMessage(input),
  },
}));
vi.mock("@/lib/events", () => ({
  publish: (event: unknown) => publish(event),
}));

import { sendMessage, buildUseCaseResponse } from "../sendMessage";

const base = {
  receiverId: "t-1",
  body: "سلام",
  senderId: "u-1",
  senderName: "علی",
  senderRole: "STUDENT" as const,
};

describe("sendMessage use case ACL (B-08)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findSafeUserById.mockResolvedValue({ id: "t-1", name: "معلم" });
    canUsersMessage.mockResolvedValue(true);
    createMessage.mockResolvedValue({
      id: "m-1",
      senderId: "u-1",
      receiverId: "t-1",
      body: "سلام",
    });
    publish.mockResolvedValue(undefined);
  });

  it("refuses a receiver the sender has no relationship with", async () => {
    canUsersMessage.mockResolvedValue(false);
    const result = await sendMessage(base);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(403);
    expect(createMessage).not.toHaveBeenCalled();
  });

  it("checks the ACL with the authenticated role and id", async () => {
    await sendMessage(base);
    expect(canUsersMessage).toHaveBeenCalledWith(
      { id: "u-1", role: "STUDENT" },
      "t-1",
    );
  });

  it("creates and publishes when the relationship is allowed", async () => {
    const result = await sendMessage(base);
    expect(result.ok).toBe(true);
    expect(createMessage).toHaveBeenCalledOnce();
    expect(publish).toHaveBeenCalledWith(
      expect.objectContaining({ type: "message:sent", receiverId: "t-1" }),
    );
    if (result.ok) {
      expect(buildUseCaseResponse(result).status).toBe(201);
    }
  });

  it("returns 404 before the ACL for an unknown receiver", async () => {
    findSafeUserById.mockResolvedValue(null);
    const result = await sendMessage(base);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(404);
    expect(canUsersMessage).not.toHaveBeenCalled();
  });
});
