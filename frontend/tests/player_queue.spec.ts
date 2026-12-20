import { test, expect } from "@playwright/test";
import { mockLibrary, releaseId } from "./fixtures";

test("queue additions stay idle, reject duplicates and play in order until the end", async ({
  page,
}, testInfo) => {
  await mockLibrary(page);
  await page.goto(`/#/releases/${releaseId}`);
  await page.getByRole("button", { name: "Add to queue: First Light", exact: true }).click();
  await page.getByRole("button", { name: "Add to queue: Second Light", exact: true }).click();
  await expect(page.getByRole("button", { name: "Queued: First Light" })).toBeDisabled();
  await expect(page.locator("audio")).toHaveCount(0);
  await page.getByRole("button", { name: "Open queue", exact: true }).click();
  const queue = page.getByRole("dialog", { name: "Queue", exact: true });
  await expect(queue.locator('[data-queue-state="upcoming"]')).toHaveCount(2);
  await expect.poll(async () => (await queue.boundingBox())?.y).toBeLessThan(100);
  await page.screenshot({ path: testInfo.outputPath("queue.png") });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await queue.getByRole("button", { name: "Play First Light" }).click();
  const audio = page.locator("audio");
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(false);
  await expect(queue.locator('[data-queue-state="upcoming"]')).toHaveCount(1);
  await expect(
    queue.getByRole("list", { name: "Queued tracks" }).getByRole("listitem"),
  ).toHaveCount(2);
  await expect(queue.locator('[aria-current="true"]')).toContainText("First Light");
  const currentBackground = await queue
    .locator('[data-queue-state="current"] > div')
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  const upcomingBackground = await queue
    .locator('[data-queue-state="upcoming"] > div')
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(currentBackground).not.toBe(upcomingBackground);
  await audio.evaluate((el: HTMLAudioElement) => {
    el.currentTime = 14.8;
  });
  await expect(queue.getByText("Second Light", { exact: true })).toBeVisible();
  await expect(queue.locator('[data-queue-state="upcoming"]')).toHaveCount(0);
  await expect(queue.locator('[data-queue-state="played"]')).toHaveCount(1);
  await expect(queue.locator('[aria-current="true"]')).toContainText("Second Light");
  const playedBackground = await queue
    .locator('[data-queue-state="played"] > div')
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(playedBackground).not.toBe(currentBackground);
  expect(playedBackground).not.toBe(upcomingBackground);
  await page.screenshot({ path: testInfo.outputPath("queue-states.png") });
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(false);
  await audio.evaluate((el: HTMLAudioElement) => {
    el.currentTime = 14.8;
  });
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.ended)).toBe(true);
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(true);
  await queue.getByRole("button", { name: "Collapse queue" }).press("ArrowDown");
  await expect(queue).toHaveCount(0);
});

test("adding while playing or paused preserves the audio and expanded player follows the next track", async ({
  page,
}) => {
  await mockLibrary(page);
  await page.goto(`/#/releases/${releaseId}`);
  await page.getByRole("button", { name: "Play First Light", exact: true }).click();
  const mini = page.getByRole("complementary", { name: "Now playing" });
  await expect(mini.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  const originalAudio = await page.locator("audio").elementHandle();
  await originalAudio!.evaluate((el: HTMLAudioElement) => {
    el.currentTime = 5;
  });
  await page.getByRole("button", { name: "Add to queue: Second Light" }).click();
  expect(
    await originalAudio!.evaluate(
      (el: HTMLAudioElement) => el.isConnected && !el.paused && el.currentTime >= 5,
    ),
  ).toBe(true);
  await mini.getByRole("button", { name: "Pause", exact: true }).click();
  await page.getByRole("button", { name: "Open queue", exact: true }).first().click();
  await page
    .getByRole("dialog", { name: "Queue", exact: true })
    .getByRole("button", { name: "Close queue" })
    .click();
  expect(await originalAudio!.evaluate((el: HTMLAudioElement) => el.paused)).toBe(true);
  await mini.getByRole("link", { name: "Open player: First Light" }).click();
  const player = page.getByRole("dialog", { name: "Player", exact: true });
  await expect(player.getByRole("button", { name: "Queued: First Light" })).toHaveCount(0);
  await player.getByRole("button", { name: "Play", exact: true }).click();
  await originalAudio!.evaluate((el: HTMLAudioElement) => {
    el.currentTime = 14.8;
  });
  await expect(player.getByRole("heading", { level: 1 })).toHaveText("Second Light");
  await expect(player.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await player.getByRole("button", { name: "Open queue" }).click();
  await expect(page.getByRole("dialog", { name: "Queue", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close queue" }).click();
  await expect(player.getByRole("heading", { level: 1 })).toHaveText("Second Light");
});

test("adding a track to a paused player does not start playback", async ({ page }) => {
  await mockLibrary(page);
  await page.goto(`/#/releases/${releaseId}`);
  await page.getByRole("button", { name: "Play First Light", exact: true }).click();
  const mini = page.getByRole("complementary", { name: "Now playing" });
  await mini.getByRole("button", { name: "Pause", exact: true }).click();
  const audio = await page.locator("audio").elementHandle();
  const time = await audio!.evaluate((el: HTMLAudioElement) => el.currentTime);
  await page.getByRole("button", { name: "Add to queue: Second Light" }).click();
  expect(await audio!.evaluate((el: HTMLAudioElement) => el.isConnected && el.paused)).toBe(true);
  expect(await audio!.evaluate((el: HTMLAudioElement) => el.currentTime)).toBe(time);
});

for (const title of ["First Light", "Second Light"]) {
  test(`explicit playback of ${title} clears the previous queue`, async ({ page }) => {
    await mockLibrary(page);
    await page.goto(`/#/releases/${releaseId}`);
    await page.getByRole("button", { name: "Play First Light", exact: true }).click();
    await page.getByRole("button", { name: "Add to queue: Second Light" }).click();
    await page.getByRole("button", { name: `Play ${title}`, exact: true }).click();
    const mini = page.getByRole("complementary", { name: "Now playing" });
    await expect(mini.getByRole("link", { name: `Open player: ${title}` })).toBeVisible();
    await expect(mini.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
    await mini.getByRole("button", { name: "Open queue" }).click();
    const queue = page.getByRole("dialog", { name: "Queue", exact: true });
    await expect(queue.locator('[data-queue-state="upcoming"]')).toHaveCount(0);
    await expect(queue.getByText(title, { exact: true })).toBeVisible();
  });
}

test("queue playback retains the previous track in history and clearing stops audio", async ({
  page,
}) => {
  await mockLibrary(page);
  await page.goto(`/#/releases/${releaseId}`);
  await page.getByRole("button", { name: "Play First Light", exact: true }).click();
  await page.getByRole("button", { name: "Add to queue: Second Light" }).click();
  await page
    .getByRole("complementary", { name: "Now playing" })
    .getByRole("button", { name: "Next track" })
    .click();
  await page.getByRole("button", { name: "Open queue", exact: true }).first().click();
  const queue = page.getByRole("dialog", { name: "Queue", exact: true });
  await expect(queue.locator('[data-queue-state="played"]')).toHaveCount(1);
  await expect(queue.locator('[data-queue-state="played"]').first()).toContainText("First Light");
  const audio = page.locator("audio");
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(false);
  await audio.evaluate((el: HTMLAudioElement) => {
    el.currentTime = 14.8;
  });
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.ended)).toBe(true);
  await expect(queue.locator('[data-queue-state="played"]')).toHaveCount(1);
  const element = await audio.elementHandle();
  await queue.getByRole("button", { name: "Clear queue" }).click();
  expect(await element!.evaluate((el: HTMLAudioElement) => el.paused)).toBe(true);
  await expect(audio).toHaveCount(0);
  await expect(queue.locator('[data-queue-state="current"]')).toHaveCount(0);
  await expect(queue.getByRole("button", { name: "Clear queue" })).toBeDisabled();
});

test("pending tracks can be reordered without starting playback and cleared while idle", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockLibrary(page);
  await page.goto(`/#/releases/${releaseId}`);
  await page.getByRole("button", { name: "Add to queue: First Light" }).click();
  await page.getByRole("button", { name: "Add to queue: Second Light" }).click();
  await page.getByRole("button", { name: "Open queue", exact: true }).click();
  const queue = page.getByRole("dialog", { name: "Queue", exact: true });
  const handle = queue.getByRole("button", { name: "Reorder Second Light" });
  await handle.focus();
  await handle.press("Space");
  await expect(page.locator("[data-queue-drag-overlay]")).toBeVisible();
  const liftedY = (await page.locator("[data-queue-drag-overlay]").boundingBox())!.y;
  await handle.press("ArrowUp");
  await expect
    .poll(async () => (await page.locator("[data-queue-drag-overlay]").boundingBox())!.y)
    .toBeLessThan(liftedY - 20);
  await handle.press("Space");
  await expect(queue.locator('[data-queue-state="upcoming"]').first()).toContainText(
    "Second Light",
  );
  await expect(page.locator("[data-queue-drag-overlay]")).toHaveCount(0);
  await handle.focus();
  await handle.press("Space");
  await expect(page.locator("[data-queue-drag-overlay]")).toBeVisible();
  const originalY = (await queue.locator('[data-queue-state="upcoming"]').first().boundingBox())!.y;
  await handle.press("ArrowDown");
  await expect
    .poll(async () => (await page.locator("[data-queue-drag-overlay]").boundingBox())!.y)
    .toBeGreaterThan(originalY + 20);
  await handle.press("Space");
  await expect(queue.locator('[data-queue-state="upcoming"]').first()).toContainText("First Light");
  await expect(queue.getByRole("button", { name: /^Move (up|down):/ })).toHaveCount(0);
  await expect(page.locator("audio")).toHaveCount(0);
  await queue.getByRole("button", { name: "Clear queue" }).click();
  await expect(queue.locator('[data-queue-state="upcoming"]')).toHaveCount(0);
  await expect(queue.getByText("Your queue is empty.")).toBeVisible();
});

for (const dragTarget of ["handle", "row"] as const) {
  test(`dragging from the ${dragTarget} lifts the whole row and previews sorting before release`, async ({
    page,
  }, testInfo) => {
    await mockLibrary(page);
    await page.goto(`/#/releases/${releaseId}`);
    await page.getByRole("button", { name: "Add to queue: First Light" }).click();
    await page.getByRole("button", { name: "Add to queue: Second Light" }).click();
    await page.getByRole("button", { name: "Open queue", exact: true }).click();
    const queue = page.getByRole("dialog", { name: "Queue", exact: true });
    await expect.poll(async () => (await queue.boundingBox())?.y).toBeLessThan(100);
    await expect
      .poll(() =>
        queue.evaluate((el) =>
          el.getAnimations().every((animation) => animation.playState !== "running"),
        ),
      )
      .toBe(true);
    const rows = queue.locator('[data-queue-state="upcoming"]');
    const firstBounds = (await rows.first().boundingBox())!;
    const target =
      dragTarget === "handle"
        ? queue.getByRole("button", { name: "Reorder Second Light" })
        : rows.last().getByText("Second Light", { exact: true });
    const bounds = (await target.boundingBox())!;
    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height / 2;
    const targetY = firstBounds.y + firstBounds.height / 2;
    const session =
      testInfo.project.name === "mobile" ? await page.context().newCDPSession(page) : null;
    if (session) {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x, y }],
      });
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: y - 10 }],
      });
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: targetY }],
      });
    } else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y - 10);
      await page.mouse.move(x, targetY, { steps: 8 });
    }
    const overlay = page.locator("[data-queue-drag-overlay]");
    await expect(overlay).toBeVisible();
    await expect(overlay).toContainText("Second Light");
    expect((await overlay.boundingBox())!.width).toBeGreaterThan(firstBounds.width - 2);
    await page.screenshot({ path: testInfo.outputPath("queue-drag.png") });
    await expect
      .poll(async () => (await rows.first().boundingBox())!.y)
      .toBeGreaterThan(firstBounds.y + firstBounds.height / 2);
    if (session) {
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await session.detach();
    } else await page.mouse.up();
    await expect(rows.first()).toContainText("Second Light");
    await expect(overlay).toHaveCount(0);
    await expect(page.locator("audio")).toHaveCount(0);
  });
}

test("removing pending audio preserves playback and removing current audio stops while keeping pending tracks", async ({
  page,
}) => {
  await mockLibrary(page);
  await page.goto(`/#/releases/${releaseId}`);
  await page.getByRole("button", { name: "Play First Light", exact: true }).click();
  await page.getByRole("button", { name: "Add to queue: Second Light" }).click();
  await page.getByRole("button", { name: "Open queue", exact: true }).first().click();
  const queue = page.getByRole("dialog", { name: "Queue", exact: true });
  const element = await page.locator("audio").elementHandle();
  await expect.poll(() => element!.evaluate((el: HTMLAudioElement) => el.paused)).toBe(false);
  await queue.getByRole("button", { name: "Remove from queue: Second Light" }).click();
  await expect(queue.locator('[data-queue-state="upcoming"]')).toHaveCount(0);
  expect(await element!.evaluate((el: HTMLAudioElement) => el.isConnected && !el.paused)).toBe(
    true,
  );
  await queue.getByRole("button", { name: "Close queue" }).click();
  await page.getByRole("button", { name: "Add to queue: Second Light" }).click();
  await page.getByRole("button", { name: "Open queue", exact: true }).first().click();
  await queue.getByRole("button", { name: "Remove from queue: First Light" }).click();
  expect(await element!.evaluate((el: HTMLAudioElement) => el.paused)).toBe(true);
  await expect(page.locator("audio")).toHaveCount(0);
  await expect(queue.locator('[data-queue-state="upcoming"]')).toHaveCount(1);
  await expect(queue.locator('[data-queue-state="upcoming"]').first()).toContainText(
    "Second Light",
  );
  await expect(queue.locator('[data-queue-state="current"]')).toHaveCount(0);
  await queue.getByRole("button", { name: "Play Second Light" }).click();
  await expect
    .poll(() => page.locator("audio").evaluate((el: HTMLAudioElement) => el.paused))
    .toBe(false);
});

test("play queue starts the first track and restarts the current track without clearing upcoming tracks", async ({
  page,
}) => {
  await mockLibrary(page);
  await page.goto(`/#/releases/${releaseId}`);
  await page.getByRole("button", { name: "Add to queue: First Light" }).click();
  await page.getByRole("button", { name: "Add to queue: Second Light" }).click();
  await page.getByRole("button", { name: "Open queue", exact: true }).click();
  const queue = page.getByRole("dialog", { name: "Queue", exact: true });
  await queue.getByRole("button", { name: "Play queue from start" }).click();
  await expect(queue.locator('[data-queue-state="upcoming"]')).toHaveCount(1);
  await expect(queue.locator('[data-queue-state="upcoming"]')).toContainText("Second Light");
  const audio = page.locator("audio");
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(false);
  const element = await audio.elementHandle();
  await audio.evaluate((el: HTMLAudioElement) => {
    el.pause();
    el.currentTime = 5;
  });
  await queue.getByRole("button", { name: "Play queue from start" }).click();
  expect(
    await element!.evaluate(
      (el: HTMLAudioElement) => el.isConnected && !el.paused && el.currentTime < 2,
    ),
  ).toBe(true);
  await expect(queue.locator('[data-queue-state="upcoming"]')).toContainText("Second Light");
  await queue.getByRole("button", { name: "Clear queue" }).click();
  await expect(queue.getByRole("button", { name: "Play queue from start" })).toBeDisabled();
});

test("queue repeat wraps after natural playback and previous and next preserve queue order", async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockLibrary(page);
  await page.goto(`/#/releases/${releaseId}`);
  await page.getByRole("button", { name: "Play First Light", exact: true }).click();
  await page.getByRole("button", { name: "Add to queue: Second Light" }).click();
  const mini = page.getByRole("complementary", { name: "Now playing" });
  const audio = page.locator("audio");
  await expect(mini.getByRole("button", { name: "Previous track" })).toBeDisabled();
  await mini.getByRole("button", { name: "Next track" }).click();
  await expect(mini.getByRole("link", { name: "Open player: Second Light" })).toBeVisible();
  await expect(mini.getByLabel("2 tracks in queue")).toBeVisible();
  await expect(mini.getByRole("button", { name: "Next track" })).toBeDisabled();
  await mini.getByRole("button", { name: "Previous track" }).click();
  await expect(mini.getByRole("link", { name: "Open player: First Light" })).toBeVisible();
  await mini.getByRole("button", { name: "Repeat mode" }).click();
  expect(await audio.evaluate((el: HTMLAudioElement) => el.loop)).toBe(true);
  await mini.getByRole("button", { name: "Repeat mode" }).click();
  await expect(mini.getByRole("button", { name: "Repeat mode" })).toHaveAttribute(
    "title",
    "リピート: キュー全体（クリックでシャッフル）",
  );
  expect(await audio.evaluate((el: HTMLAudioElement) => el.loop)).toBe(false);
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(false);
  await audio.evaluate((el: HTMLAudioElement) => {
    el.currentTime = 14.8;
  });
  await expect(mini.getByRole("link", { name: "Open player: Second Light" })).toBeVisible();
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(false);
  await mini.getByRole("button", { name: "Open queue" }).click();
  const queue = page.getByRole("dialog", { name: "Queue", exact: true });
  await expect(queue.locator('[data-queue-state="played"]')).toHaveCount(1);
  await expect(queue.locator('[data-queue-state="played"]')).toContainText("First Light");
  await page.screenshot({ path: testInfo.outputPath("queue-history.png") });
  await queue.getByRole("button", { name: "Close queue" }).click();
  await audio.evaluate((el: HTMLAudioElement) => {
    el.currentTime = 14.8;
  });
  await expect(mini.getByRole("link", { name: "Open player: First Light" })).toBeVisible();
  await expect(mini.getByLabel("2 tracks in queue")).toBeVisible();
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(false);
  await mini.getByRole("button", { name: "Repeat mode" }).click();
  await mini.getByRole("button", { name: "Repeat mode" }).click();
  await expect(mini.getByRole("button", { name: "Repeat mode" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await page.screenshot({ path: testInfo.outputPath("navigation-controls.png") });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("a single track repeats the queue and retained history can be replayed after removing the current track", async ({
  page,
}) => {
  await mockLibrary(page);
  await page.goto(`/#/releases/${releaseId}`);
  await page.getByRole("button", { name: "Play First Light", exact: true }).click();
  const mini = page.getByRole("complementary", { name: "Now playing" });
  const audio = page.locator("audio");
  await mini.getByRole("button", { name: "Repeat mode" }).click();
  await mini.getByRole("button", { name: "Repeat mode" }).click();
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(false);
  await audio.evaluate((el: HTMLAudioElement) => {
    el.currentTime = 14.8;
  });
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime)).toBeLessThan(2);
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(false);
  await page.getByRole("button", { name: "Add to queue: Second Light" }).click();
  await mini.getByRole("button", { name: "Next track" }).click();
  await mini.getByRole("button", { name: "Open queue" }).click();
  const queue = page.getByRole("dialog", { name: "Queue", exact: true });
  await queue.getByRole("button", { name: "Remove from queue: Second Light" }).click();
  await expect(audio).toHaveCount(0);
  await expect(queue.getByRole("button", { name: "Play queue from start" })).toBeEnabled();
  await queue.getByRole("button", { name: "Play queue from start" }).click();
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(false);
  await expect(queue.locator('[data-queue-state="upcoming"]')).toHaveCount(0);
});

test("played and current tracks can be reordered without interrupting audio", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockLibrary(page);
  await page.goto(`/#/releases/${releaseId}`);
  await page.getByRole("button", { name: "Play First Light", exact: true }).click();
  await page.getByRole("button", { name: "Add to queue: Second Light" }).click();
  const mini = page.getByRole("complementary", { name: "Now playing" });
  await mini.getByRole("button", { name: "Next track" }).click();
  await mini.getByRole("button", { name: "Pause", exact: true }).click();
  const audio = await page.locator("audio").elementHandle();
  await audio!.evaluate((el: HTMLAudioElement) => {
    el.currentTime = 3;
  });
  await mini.getByRole("button", { name: "Open queue" }).click();
  const queue = page.getByRole("dialog", { name: "Queue", exact: true });
  const rows = queue.getByRole("listitem");
  const reorder = async (title: string, direction: "ArrowDown" | "ArrowUp") => {
    await expect
      .poll(() =>
        rows.evaluateAll((elements) =>
          elements.every((el) =>
            el.getAnimations().every((animation) => animation.playState !== "running"),
          ),
        ),
      )
      .toBe(true);
    const handle = queue.getByRole("button", { name: `Reorder ${title}` });
    await handle.focus();
    await handle.press("Space");
    const overlay = page.locator("[data-queue-drag-overlay]");
    await expect(overlay).toBeVisible();
    const y = (await overlay.boundingBox())!.y;
    await handle.press(direction);
    if (direction === "ArrowDown")
      await expect.poll(async () => (await overlay.boundingBox())!.y).toBeGreaterThan(y + 20);
    else await expect.poll(async () => (await overlay.boundingBox())!.y).toBeLessThan(y - 20);
    await handle.press("Space");
    await expect(overlay).toHaveCount(0);
  };
  await reorder("First Light", "ArrowDown");
  await expect(rows.first()).toContainText("Second Light");
  await expect(queue.locator('[data-queue-state="upcoming"]')).toContainText("First Light");
  await reorder("Second Light", "ArrowDown");
  await expect(rows.first()).toContainText("First Light");
  await expect(queue.locator('[data-queue-state="played"]')).toContainText("First Light");
  await reorder("Second Light", "ArrowUp");
  await expect(rows.first()).toContainText("Second Light");
  expect(
    await audio!.evaluate((el: HTMLAudioElement) => ({
      connected: el.isConnected,
      paused: el.paused,
      time: el.currentTime,
    })),
  ).toEqual({ connected: true, paused: true, time: 3 });
  await queue.getByRole("button", { name: "Close queue" }).click();
  await mini.getByRole("button", { name: "Next track" }).click();
  await expect(mini.getByRole("link", { name: "Open player: First Light" })).toBeVisible();
});

test("playing a queued track moves it to the front and disables the current row play button", async ({
  page,
}) => {
  await mockLibrary(page);
  await page.goto(`/#/releases/${releaseId}`);
  await page.getByRole("button", { name: "Play First Light", exact: true }).click();
  await page.getByRole("button", { name: "Add to queue: Second Light" }).click();
  await page.getByRole("button", { name: "Open queue", exact: true }).first().click();
  const queue = page.getByRole("dialog", { name: "Queue", exact: true });
  const rows = queue.getByRole("listitem");
  await expect(queue.getByRole("button", { name: "Play First Light", exact: true })).toBeDisabled();
  await queue.getByRole("button", { name: "Play Second Light", exact: true }).click();
  await expect(rows.first()).toContainText("Second Light");
  await expect(rows.last()).toContainText("First Light");
  await expect(rows.first()).toHaveAttribute("aria-current", "true");
  await expect(
    queue.getByRole("button", { name: "Play Second Light", exact: true }),
  ).toBeDisabled();
  await expect(queue.getByRole("button", { name: "Play First Light", exact: true })).toBeEnabled();
  const audio = page.locator("audio");
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.paused)).toBe(false);
  await audio.evaluate((el: HTMLAudioElement) => {
    el.currentTime = 14.8;
  });
  await expect(rows.last()).toHaveAttribute("aria-current", "true");
  await expect(rows.first()).toContainText("Second Light");
  await queue.getByRole("button", { name: "Play Second Light", exact: true }).click();
  await expect(rows.first()).toHaveAttribute("aria-current", "true");
  await expect(rows.first()).toContainText("Second Light");
  await expect(rows.last()).toContainText("First Light");
  await expect(queue.locator('[data-queue-state="played"]')).toHaveCount(0);
  await expect(rows).toHaveCount(2);
});
