import { afterEach, describe, expect, it, vi } from "vitest";

const { getProjects } = vi.hoisted(() => ({ getProjects: vi.fn() }));
vi.mock("@/src/services/projectServices", () => ({ getProjects }));

import { data } from "./+data";

const projects = [
  { id: "1", slug: "elso", name: "Első" },
  { id: "2", slug: "masodik", name: "Második" },
  { id: "3", slug: "harmadik", name: "Harmadik" },
];

afterEach(() => {
  vi.clearAllMocks();
});

describe("project page +data", () => {
  it("finds the project by slug, with its neighbours", async () => {
    getProjects.mockResolvedValue(projects);
    const result = await data({ lang: "en", routeParams: { slug: "masodik" } });
    expect(getProjects).toHaveBeenCalledWith("en");
    expect(result.project).toEqual(projects[1]);
    expect(result.previousProject).toEqual({ slug: "elso", name: "Első" });
    expect(result.nextProject).toEqual({ slug: "harmadik", name: "Harmadik" });
    expect(result.notFound).toBe(false);
  });

  it("is not found for an unknown slug", async () => {
    getProjects.mockResolvedValue(projects);
    const result = await data({ routeParams: { slug: "nincs" } });
    expect(result).toMatchObject({ project: null, notFound: true, fetchError: false });
  });

  it("reports a failed fetch", async () => {
    getProjects.mockRejectedValue(new Error("down"));
    const result = await data({ routeParams: { slug: "elso" } });
    expect(result).toMatchObject({ project: null, notFound: false, fetchError: true });
  });
});
