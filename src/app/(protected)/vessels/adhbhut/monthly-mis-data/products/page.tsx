"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import type { JSONContent } from "@tiptap/react";
import RichTextEditor from "../RichTextEditor";

type Product = {
  id: string;
  name: string;
  description: JSONContent;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function descriptionText(value: unknown): string {
  if (!isRecord(value)) return "";
  if (value.type === "text" && typeof value.text === "string") {
    return value.text;
  }
  return Array.isArray(value.content)
    ? value.content.map(descriptionText).join(" ")
    : "";
}

async function parseResponse(response: Response): Promise<unknown> {
  const result: unknown = await response.json();

  if (!response.ok) {
    throw new Error(
      isRecord(result) && typeof result.error === "string"
        ? result.error
        : "The request could not be completed.",
    );
  }

  return result;
}

export default function ViewProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState<Product | null>(null);
  const [editing, setEditing] = useState(false);
  const [description, setDescription] = useState<JSONContent>({
    type: "doc",
    content: [{ type: "paragraph" }],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function loadProducts() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/adhbhut/products", {
        cache: "no-store",
      });
      const result = await parseResponse(response);

      if (
        !isRecord(result) ||
        !Array.isArray(result.products) ||
        !result.products.every(
          (item) =>
            isRecord(item) &&
            typeof item.id === "string" &&
            typeof item.name === "string" &&
            isRecord(item.description),
        )
      ) {
        throw new Error("The server returned an invalid products list.");
      }

      setProducts(result.products as Product[]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load products.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadProducts();
  }, []);

  async function saveDescription() {
    if (!selected) return;
    if (!window.confirm("Save these description changes?")) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `/api/adhbhut/products?id=${encodeURIComponent(selected.id)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ description }),
        },
      );
      await parseResponse(response);

      const updated = { ...selected, description };
      setProducts((current) =>
        current.map((product) =>
          product.id === updated.id ? updated : product,
        ),
      );
      setSelected(updated);
      setEditing(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save description.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteProduct(product: Product) {
    if (!window.confirm(`Are you sure you want to delete ${product.name}?`)) {
      return;
    }

    setError("");

    try {
      const response = await fetch(
        `/api/adhbhut/products?id=${encodeURIComponent(product.id)}`,
        { method: "DELETE" },
      );
      await parseResponse(response);

      setProducts((current) =>
        current.filter((item) => item.id !== product.id),
      );
      if (selected?.id === product.id) setSelected(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete product.");
    }
  }

  return (
    <main className="min-h-svh bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <Link
            href="/vessels/adhbhut/monthly-mis-data"
            className="text-sm font-semibold text-sky-800 hover:text-sky-600"
          >
            &larr; Monthly MIS and ACM Data
          </Link>
          <h1 className="mt-4 text-2xl font-bold sm:text-3xl">
            View Products
          </h1>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8">
        {error && (
          <p role="alert" className="mb-4 border border-red-200 bg-red-50 p-3 text-red-800">
            {error}
          </p>
        )}

        {loading ? (
          <p role="status">Loading products...</p>
        ) : products.length === 0 ? (
          <p className="border border-slate-200 bg-white p-6 text-slate-600">
            No products found.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <article key={product.id} className="border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(product);
                      setDescription(product.description);
                      setEditing(false);
                    }}
                    className="text-left text-lg font-bold text-sky-900 hover:underline"
                  >
                    {product.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteProduct(product)}
                    aria-label={`Delete ${product.name}`}
                    className="text-red-700 hover:bg-red-50"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>

                <p className="mt-3 line-clamp-1 text-sm text-slate-600">
                  {descriptionText(product.description) || "No description"}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/50 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-label={selected.name}
            className="my-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto bg-white p-5 shadow-xl"
          >
            <h2 className="mb-4 text-xl font-bold">{selected.name}</h2>

            <RichTextEditor
              key={`${selected.id}-${editing ? "edit" : "view"}`}
              value={editing ? description : selected.description}
              onChange={editing ? setDescription : undefined}
              readOnly={!editing}
            />

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelected(null);
                  setEditing(false);
                }}
                className="min-h-10 border border-slate-300 px-4 font-semibold"
              >
                Close
              </button>

              {editing ? (
                <button
                  type="button"
                  onClick={() => void saveDescription()}
                  disabled={saving}
                  className="min-h-10 bg-emerald-700 px-4 font-semibold text-white disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDescription(selected.description);
                    setEditing(true);
                  }}
                  className="inline-flex min-h-10 items-center gap-2 bg-sky-800 px-4 font-semibold text-white"
                >
                  <Pencil size={16} />
                  Edit Description
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}