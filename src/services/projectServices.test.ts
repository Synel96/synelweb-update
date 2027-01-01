import { afterEach, describe, expect, it, vi } from "vitest";
import { getProjects, projectExcerpt, projectSlug } from "./projectServices";

function mockFetchOnce(body: unknown, ok = true) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok,
      json: async () => body,
    })
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const CLOUD_NAME = "dmwulp3dl";

describe("getProjects", () => {
  it("throws when the response is not ok", async () => {
    mockFetchOnce([], false);
    await expect(getProjects("en")).rejects.toThrow("Failed to fetch projects.");
  });

  it("filters out inactive projects", async () => {
    mockFetchOnce([
      { id: 1, name: "Hidden", isActive: false },
      { id: 2, name: "Visible", isActive: true },
    ]);
    const projects = await getProjects("en");
    expect(projects.map((p) => p.name)).toEqual(["Visible"]);
  });

  it("marks SynelWeb's own projects", async () => {
    mockFetchOnce([
      { id: 1, name: "SynelWeb", isOwnProject: true },
      { id: 2, name: "Client site" },
    ]);
    const projects = await getProjects("en");
    expect(Object.fromEntries(projects.map((p) => [p.name, p.isOwnProject]))).toEqual({
      SynelWeb: true,
      "Client site": false,
    });
  });

  it("localizes the description for the requested language", async () => {
    mockFetchOnce([
      { id: 1, name: "Proj", description: { en: "English text", hu: "Magyar szoveg" } },
    ]);
    const [project] = await getProjects("hu");
    expect(project.description).toBe("Magyar szoveg");
  });

  it("de-duplicates and normalizes image URL candidates from many legacy fields", async () => {
    mockFetchOnce([
      {
        id: 1,
        name: "Proj",
        images: [`https://res.cloudinary.com/${CLOUD_NAME}/image/upload/a.png`],
        preview_image_url: `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/a.png`,
        image: `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/b.png`,
      },
    ]);
    const [project] = await getProjects("en");
    // "a.png" appears twice across different fields but should only be counted once.
    expect(project.previewImage).toBe(
      `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/f_auto,q_auto/a.png`
    );
    expect(project.otherImages).toEqual([
      `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/f_auto,q_auto/b.png`,
    ]);
  });

  it("passes a raw (non-Cloudinary) absolute URL through withCloudinaryAutoParams unchanged", async () => {
    mockFetchOnce([{ id: 1, name: "Proj", image: "https://example.com/pic.png" }]);
    const [project] = await getProjects("en");
    expect(project.previewImage).toBe("https://example.com/pic.png");
  });

  it("defaults stack, scores and liveUrl when absent", async () => {
    mockFetchOnce([{ id: 1, name: "Proj" }]);
    const [project] = await getProjects("en");
    expect(project.stack).toEqual([]);
    expect(project.mobileScores).toEqual([]);
    expect(project.desktopScores).toEqual([]);
    expect(project.liveUrl).toBe("");
    expect(project.previewImage).toBe("");
    expect(project.otherImages).toEqual([]);
  });

  it("sorts by order, falling back to id", async () => {
    mockFetchOnce([
      { id: 5, name: "B", order: 2 },
      { id: 1, name: "A", order: 1 },
    ]);
    const projects = await getProjects("en");
    expect(projects.map((p) => p.name)).toEqual(["A", "B"]);
  });

  it("defaults to newest-first when no project has an explicit order", async () => {
    mockFetchOnce([
      { id: 1, name: "Oldest" },
      { id: 3, name: "Newest" },
      { id: 2, name: "Middle" },
    ]);
    const projects = await getProjects("en");
    expect(projects.map((p) => p.name)).toEqual(["Newest", "Middle", "Oldest"]);
  });
});

describe("project page fields", () => {
  it("uses the backend slug, or makes one from the name", async () => {
    mockFetchOnce([
      { id: 1, name: "Alphadent", slug: "alphadent" },
      { id: 2, name: "Craft & Bean – Kávézó" },
    ]);
    const projects = await getProjects("hu");
    expect(projects.map((p) => p.slug)).toEqual(["craft-bean-kavezo", "alphadent"]);
  });

  it("reads the long Markdown text per language", async () => {
    mockFetchOnce([{ id: 1, name: "P", details: { hu: "## Feladat\n\nSzöveg", en: "", de: "" } }]);
    expect((await getProjects("hu"))[0].details).toBe("## Feladat\n\nSzöveg");
  });
});

describe("projectExcerpt", () => {
  it("keeps a short text as it is", () => {
    expect(projectExcerpt("Rövid leírás.")).toBe("Rövid leírás.");
  });

  it("cuts a long text at a sentence end", () => {
    const text = `${"Első mondat, ami elég hosszú ahhoz, hogy számítson".repeat(2)}. Második mondat ${"x ".repeat(80)}`;
    expect(projectExcerpt(text)).toMatch(/számítson\.$/);
  });
});

describe("projectSlug", () => {
  it("falls back to the id for a name without letters", () => {
    expect(projectSlug("???", "7")).toBe("7");
  });
});
