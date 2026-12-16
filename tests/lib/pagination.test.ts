import { describe, expect, it } from "vitest";
import { PAGE_SIZE, pageCount, pageWindow, parsePage } from "@/lib/pagination";

describe("parsePage", () => {
  it("lee enteros positivos y descarta basura", () => {
    expect(parsePage(undefined)).toBe(1);
    expect(parsePage("3")).toBe(3);
    expect(parsePage("abc")).toBe(1);
    expect(parsePage("-3")).toBe(1);
    expect(parsePage("0")).toBe(1);
    expect(parsePage("2.7")).toBe(2);
    expect(parsePage(["2", "5"])).toBe(2);
    expect(parsePage("99999999")).toBe(10000);
  });
});

describe("pageCount", () => {
  it("siempre hay al menos una página", () => {
    expect(PAGE_SIZE).toBe(60);
    expect(pageCount(0)).toBe(1);
    expect(pageCount(60)).toBe(1);
    expect(pageCount(61)).toBe(2);
    expect(pageCount(226)).toBe(4);
  });
});

describe("pageWindow", () => {
  it("muestra primera, última, vecinas de la actual y … en los saltos", () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(1, 4)).toEqual([1, 2, 3, 4]);
    expect(pageWindow(5, 10)).toEqual([1, "…", 4, 5, 6, "…", 10]);
    expect(pageWindow(1, 10)).toEqual([1, 2, "…", 10]);
    expect(pageWindow(10, 10)).toEqual([1, "…", 9, 10]);
    expect(pageWindow(3, 10)).toEqual([1, 2, 3, 4, "…", 10]);
  });

  it("en modo compacto (móvil) deja solo primera, actual y última", () => {
    expect(pageWindow(5, 10, 0)).toEqual([1, "…", 5, "…", 10]);
    expect(pageWindow(1, 10, 0)).toEqual([1, "…", 10]);
    expect(pageWindow(3, 10, 0)).toEqual([1, 2, 3, "…", 10]);
    expect(pageWindow(10, 10, 0)).toEqual([1, "…", 10]);
    expect(pageWindow(2, 3, 0)).toEqual([1, 2, 3]);
  });
});
