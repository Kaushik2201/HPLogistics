"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { Menu, Pencil, Trash2, X } from "lucide-react";
import type { JSONContent } from "@tiptap/react";
import RichTextEditor from "./RichTextEditor";
import { useRouter } from "next/navigation";

type Product = {
  id: string;
  name: string;
  description: JSONContent;
};

type Section =
  | "home"
  | "upload-acm"
  | "upload-cost"
  | "transit-acm"
  | "create-voyage"
  | "loading-data"
  | "products";

type NavigationAction =
  | Section
  | "add-product"
  | "view-product"
  | "edit-voyage-data"
  | "add-port-data";
  

const sectionTitles: Record<Exclude<Section, "home" | "products">, string> = {
  "upload-acm": "Upload ACM Sheet",
  "upload-cost": "Upload Cost Per MT Sheet",
  "transit-acm": "In Transit ACM",
  "create-voyage": "Create Voyage Numbers",
  "loading-data": "Loading/Discharging Data",
};

function emptyDescription(): JSONContent {
  return {
    type: "doc",
    content: [{ type: "paragraph" }],
  };
}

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

async function readResponse(response: Response): Promise<unknown> {
  const result: unknown = await response.json();

  if (!response.ok) {
    const message =
      isRecord(result) && typeof result.error === "string"
        ? result.error
        : "The request could not be completed.";
    throw new Error(message);
  }

  return result;
}

function ActionButton({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-10 w-full cursor-pointer rounded px-2 py-2 text-center text-sm font-semibold text-slate-700 hover:bg-slate-100"
    >
      {children}
    </button>
  );
}

function MonthlyMisNavigation({
  onSelect,
}: {
  onSelect: (action: NavigationAction) => void;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [drawerOpen]);

  function select(action: NavigationAction) {
    onSelect(action);
    setDrawerOpen(false);
  }

  function closeDesktopMenus(event: React.MouseEvent<HTMLButtonElement>) {
    event.currentTarget
      .closest("details")
      ?.removeAttribute("open");
  }

  return (
    <>
      <nav
        aria-label="Monthly MIS sections"
        className="hidden w-full grid-cols-5 items-center border-b border-slate-200 bg-white px-4 py-3 lg:grid lg:px-8"
      >
        <ActionButton onClick={() => select("upload-acm")}>
          Upload ACM Sheet
        </ActionButton>
        <ActionButton onClick={() => select("upload-cost")}>
          Upload Cost Per MT Sheet
        </ActionButton>
        <ActionButton onClick={() => select("transit-acm")}>
          In Transit ACM
        </ActionButton>

        <details className="relative">
          <summary className="min-h-10 cursor-pointer rounded px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
            Operations
          </summary>
          <div className="absolute left-0 top-full z-30 mt-1 grid min-w-56 gap-1 border border-slate-200 bg-white p-2 shadow-lg">
            <button
              type="button"
              onClick={(event) => {
                closeDesktopMenus(event);
                select("create-voyage");
              }}
              className="min-h-10 px-3 py-2 text-left text-sm hover:bg-slate-100"
            >
              Create Voyage Numbers
            </button>
            <button
              type="button"
              onClick={(event) => {
                closeDesktopMenus(event);
                select("loading-data");
              }}
              className="min-h-10 px-3 py-2 text-left text-sm hover:bg-slate-100"
            >
              Loading/Discharging Data
            </button>
            <button
              type="button"
              onClick={(event) => {
                closeDesktopMenus(event);
                select("edit-voyage-data");
              }}
              className="min-h-10 px-3 py-2 text-left text-sm hover:bg-slate-100"
            >
              Edit Voyage Data
            </button>
                        <button
              type="button"
              onClick={(event) => {
                closeDesktopMenus(event);
                select("add-port-data");
              }}
              className="min-h-10 px-3 py-2 text-left text-sm hover:bg-slate-100"
            >
              Add Port Data
            </button>
          </div>
        </details>

        <details className="relative">
          <summary className="min-h-10 cursor-pointer rounded px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
            Product Management
          </summary>
          <div className="absolute left-0 top-full z-30 mt-1 grid min-w-56 gap-1 border border-slate-200 bg-white p-2 shadow-lg">
            <button
              type="button"
              onClick={(event) => {
                closeDesktopMenus(event);
                select("add-product");
              }}
              className="min-h-10 px-3 py-2 text-left text-sm hover:bg-slate-100"
            >
              Add Product
            </button>
            <button
              type="button"
              onClick={(event) => {
                closeDesktopMenus(event);
                select("view-product");
              }}
              className="min-h-10 px-3 py-2 text-left text-sm hover:bg-slate-100"
            >
              View Product
            </button>
          </div>
        </details>
      </nav>

      <div className="border-b border-slate-200 bg-white p-3 lg:hidden">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-expanded={drawerOpen}
          aria-label="Open navigation menu"
          className="inline-flex min-h-11 items-center gap-2 border border-slate-300 px-4 font-semibold"
        >
          <Menu size={20} />
          Menu
        </button>
      </div>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 bg-black/50"
          />

          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Monthly MIS menu"
            className="absolute inset-y-0 right-0 w-80 max-w-[85vw] animate-[slide-in_200ms_ease-out] overflow-y-auto bg-white p-5 shadow-xl"
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-bold">Monthly MIS Menu</h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="grid size-10 place-items-center border border-slate-300"
              >
                <X size={20} />
              </button>
            </div>

            <nav className="grid gap-2" aria-label="Mobile sections">
              <ActionButton onClick={() => select("upload-acm")}>
                Upload ACM Sheet
              </ActionButton>
              <ActionButton onClick={() => select("upload-cost")}>
                Upload Cost Per MT Sheet
              </ActionButton>
              <ActionButton onClick={() => select("transit-acm")}>
                In Transit ACM
              </ActionButton>

              <details className="border-t border-slate-200 pt-2">
                <summary className="cursor-pointer rounded px-3 py-2 text-sm font-semibold">
                  Operations
                </summary>
                <div className="ml-3 grid gap-1 pt-1">
                  <ActionButton onClick={() => select("create-voyage")}>
                    Create Voyage Numbers
                  </ActionButton>
                  <ActionButton onClick={() => select("loading-data")}>
                    Loading/Discharging Data
                  </ActionButton>
                  <ActionButton onClick={() => select("edit-voyage-data")}>
                    Edit Voyage Data
                  </ActionButton>
                  <ActionButton onClick={() => select("add-port-data")}>
                    Add Port Data
                  </ActionButton>
                </div>
              </details>

              <details className="border-t border-slate-200 pt-2">
                <summary className="cursor-pointer rounded px-3 py-2 text-sm font-semibold">
                  Product Management
                </summary>
                <div className="ml-3 grid gap-1 pt-1">
                  <ActionButton onClick={() => select("add-product")}>
                    Add Product
                  </ActionButton>
                  <ActionButton onClick={() => select("view-product")}>
                    View Product
                  </ActionButton>
                </div>
              </details>
            </nav>
          </aside>
        </div>
      )}
    </>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-60 grid place-items-center overflow-y-auto bg-black/50 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="my-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto bg-white p-5 shadow-xl sm:p-7"
      >
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="text-xl font-bold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="grid size-10 shrink-0 place-items-center border border-slate-300 hover:bg-slate-100"
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

export default function MonthlyMisDataPage() {
  const [activeSection, setActiveSection] = useState<Section>("home");

  const [products, setProducts] = useState<Product[]>([]);
  const [showProducts, setShowProducts] = useState(false);
  const [productsLoaded, setProductsLoaded] = useState(false);
  const [loadingProducts, setLoadingProducts] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [productName, setProductName] = useState("");
  const [newDescription, setNewDescription] =
    useState<JSONContent>(emptyDescription());

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [editingDescription, setEditingDescription] = useState(false);
  const [editedDescription, setEditedDescription] =
    useState<JSONContent>(emptyDescription());

  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletingVoyageId, setDeletingVoyageId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [voyageOpen, setVoyageOpen] = useState(false);
  const [voyageNumber, setVoyageNumber] = useState("");
  const [savingVoyage, setSavingVoyage] = useState(false);
  const [voyageError, setVoyageError] = useState("");

  const router = useRouter();

  const [csvPopup, setCsvPopup] = useState<CsvPopupKind | null>(null);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [loadingDischargingOpen, setLoadingDischargingOpen] = useState(false);

  const [voyageStatus, setVoyageStatus] = useState<VoyageStatus>("Open");
  const [voyages, setVoyages] = useState<Voyage[]>([]);
  const [loadingVoyages, setLoadingVoyages] = useState(true);
  const [voyageListError, setVoyageListError] = useState("");

  async function loadProducts(): Promise<void> {
    setShowProducts(true);
    setLoadingProducts(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/adhbhut/products", {
        cache: "no-store",
      });
      const result = await readResponse(response);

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
      setProductsLoaded(true);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not load products.",
      );
    } finally {
      setLoadingProducts(false);
    }
  }

  function openAddDialog() {
    setProductName("");
    setNewDescription(emptyDescription());
    setError("");
    setNotice("");
    setAddOpen(true);
  }

  function handleNavigation(action: NavigationAction) {
    setError("");
    setNotice("");

    if (action === "add-product") {
      setActiveSection("products");
      openAddDialog();
      return;
    }

    if (action === "upload-acm") {
      setCsvFile(null);
      setCsvPopup("ACM Sheet");
      return;
    }

    if (action === "upload-cost") {
      setCsvFile(null);
      setCsvPopup("Cost Per MT Sheet");
      return;
    }

    if (action === "transit-acm") {
      router.push("/vessels/adhbhut/monthly-mis-data/in-transit-acm");
      return;
    }

    if (action === "view-product") {
      router.push("/vessels/adhbhut/monthly-mis-data/products");
      return;
    }

    if (action === "loading-data") {
      router.push(
        "/vessels/adhbhut/monthly-mis-data/loading-discharging-data",
      );
      return;
    }

    if (action === "create-voyage") {
      setVoyageNumber("");
      setVoyageError("");
      setVoyageOpen(true);
      return;
    }

    if (action === "edit-voyage-data") {
      router.push(
        "/vessels/adhbhut/monthly-mis-data/loading-discharging-data?mode=edit",
      );
      return;
    }

    if (action === "add-port-data") {
      router.push("/vessels/adhbhut/monthly-mis-data/add-port-data");
      return;
    }

    setActiveSection(action);
  }

  async function addProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/adhbhut/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: productName,
          description: newDescription,
        }),
      });

      await readResponse(response);
      setAddOpen(false);

      if (showProducts) {
        await loadProducts();
      }

      setNotice("Product added.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add product.");
    } finally {
      setSaving(false);
    }
  }

  function openProduct(product: Product) {
    setSelectedProduct(product);
    setEditedDescription(product.description);
    setEditingDescription(false);
    setError("");
    setNotice("");
  }

  function startEditingDescription() {
    if (!selectedProduct) return;

    setEditedDescription(selectedProduct.description);
    setEditingDescription(true);
    setError("");
    setNotice("");
  }

  async function saveDescription() {
    if (!selectedProduct) return;
    if (!window.confirm("Save these description changes?")) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `/api/adhbhut/products?id=${encodeURIComponent(selectedProduct.id)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ description: editedDescription }),
        },
      );

      await readResponse(response);

      const updatedProduct = {
        ...selectedProduct,
        description: editedDescription,
      };

      setSelectedProduct(updatedProduct);
      setProducts((current) =>
        current.map((product) =>
          product.id === updatedProduct.id ? updatedProduct : product,
        ),
      );
      setEditingDescription(false);
      setNotice("Product description saved.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not save the description.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteProduct(product: Product) {
    if (!window.confirm(`Are you sure you want to delete ${product.name}?`)) {
      return;
    }

    setDeletingId(product.id);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `/api/adhbhut/products?id=${encodeURIComponent(product.id)}`,
        { method: "DELETE" },
      );

      await readResponse(response);

      setProducts((current) =>
        current.filter((item) => item.id !== product.id),
      );

      if (selectedProduct?.id === product.id) {
        setSelectedProduct(null);
      }

      setNotice("Product deleted.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not delete the product.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function createVoyage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingVoyage(true);
    setVoyageError("");
    setNotice("");

    try {
      const response = await fetch("/api/adhbhut/voyages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voyageNumber }),
      });

      const result = await readResponse(response);

      if (!isRecord(result) || typeof result.voyageNumber !== "string") {
        throw new Error("The server returned an invalid response.");
      }

      setVoyageOpen(false);
      setVoyageNumber("");
      setNotice(`Voyage ${result.voyageNumber} saved with status Open.`);
    } catch (cause) {
      setVoyageError(
        cause instanceof Error ? cause.message : "Could not save voyage number.",
      );
    } finally {
      setSavingVoyage(false);
    }
  }

  async function deleteVoyage(voyage: Voyage) {
    if (!window.confirm(`Delete voyage ${voyage.voyageNumber}?`)) return;

    setDeletingVoyageId(voyage.id);
    setVoyageListError("");

    try {
      const response = await fetch(
        `/api/adhbhut/voyages?id=${encodeURIComponent(voyage.id)}`,
        { method: "DELETE" },
      );
      const result: unknown = await response.json();

      if (!response.ok) {
        throw new Error(
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : "Could not delete voyage.",
        );
      }

      setVoyages((current) =>
        current.filter((item) => item.id !== voyage.id),
      );
    } catch (cause) {
      setVoyageListError(
        cause instanceof Error ? cause.message : "Could not delete voyage.",
      );
    } finally {
      setDeletingVoyageId(null);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function loadVoyages() {
      setLoadingVoyages(true);
      setVoyageListError("");

      try {
        const response = await fetch(
          `/api/adhbhut/voyages?status=${voyageStatus}`,
          { cache: "no-store" },
        );
        const result: unknown = await response.json();

        if (!response.ok) {
          const message =
            isRecord(result) && typeof result.error === "string"
              ? result.error
              : "Could not load voyages.";
          throw new Error(message);
        }

        if (
          !isRecord(result) ||
          !Array.isArray(result.voyages) ||
          !result.voyages.every(
            (item) =>
              isRecord(item) &&
              typeof item.id === "string" &&
              typeof item.voyageNumber === "string" &&
              (item.status === "Open" || item.status === "Closed"),
          )
        ) {
          throw new Error("The server returned an invalid voyages list.");
        }

        if (!cancelled) setVoyages(result.voyages as Voyage[]);
      } catch (cause) {
        if (!cancelled) {
          setVoyageListError(
            cause instanceof Error ? cause.message : "Could not load voyages.",
          );
        }
      } finally {
        if (!cancelled) setLoadingVoyages(false);
      }
    }

    void loadVoyages();

    return () => {
      cancelled = true;
    };
  }, [voyageStatus]);

  return (
    <main className="min-h-svh bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <Link
            href="/vessels/adhbhut"
            className="text-sm font-semibold text-sky-800 hover:text-sky-600"
          >
            &larr; MT Adhbhut
          </Link>
          <p className="mt-4 text-sm font-semibold uppercase text-slate-500">
            MT Adhbhut
          </p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
            Monthly MIS and ACM Data
          </h1>
        </div>
      </header>

      <MonthlyMisNavigation onSelect={handleNavigation} />

      <div className="mx-auto grid max-w-6xl gap-5 px-4 py-6 sm:px-8">
        {error && (
          <p
            role="alert"
            className="border border-red-200 bg-red-50 p-3 text-red-800"
          >
            {error}
          </p>
        )}

        {notice && (
          <p
            role="status"
            className="border border-emerald-200 bg-emerald-50 p-3 text-emerald-800"
          >
            {notice}
          </p>
        )}

        {activeSection !== "home" &&
          activeSection !== "products" && (
            <section className="border border-slate-200 bg-white p-6">
              <h2 className="text-lg font-bold">
                {sectionTitles[activeSection]}
              </h2>
              <p className="mt-2 text-slate-600">
                This section is not implemented yet.
              </p>
            </section>
          )}

        {activeSection === "products" && (
          <section aria-label="Products">
            {loadingProducts ? (
              <p role="status" className="py-6 text-slate-600">
                Loading products...
              </p>
            ) : showProducts && productsLoaded && products.length === 0 && !error ? (
              <p className="border border-slate-200 bg-white p-6 text-slate-600">
                No products found.
              </p>
            ) : showProducts && products.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {products.map((product) => {
                  const preview =
                    descriptionText(product.description)
                      .replace(/\s+/g, " ")
                      .trim() || "No description";

                  return (
                    <article
                      key={product.id}
                      className="flex min-h-40 flex-col border border-slate-200 bg-white p-5 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => openProduct(product)}
                          className="text-left text-lg font-bold text-sky-900 hover:underline"
                        >
                          {product.name}
                        </button>

                        <button
                          type="button"
                          onClick={() => void deleteProduct(product)}
                          disabled={deletingId === product.id}
                          aria-label={`Delete ${product.name}`}
                          title="Delete product"
                          className="grid size-9 shrink-0 place-items-center text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => openProduct(product)}
                        className="mt-3 line-clamp-1 text-left text-sm text-slate-600 hover:text-slate-900"
                      >
                        View its description: {preview}
                      </button>

                      <div className="mt-auto flex justify-end pt-4">
                        <button
                          type="button"
                          onClick={() => {
                            openProduct(product);
                            setEditingDescription(true);
                          }}
                          className="inline-flex min-h-9 items-center gap-2 border border-slate-300 px-3 text-sm font-semibold hover:bg-slate-100"
                        >
                          <Pencil size={15} />
                          Edit description
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : !showProducts ? (
              <p className="border border-slate-200 bg-white p-6 text-slate-600">
                Choose View Product from the Product Management menu.
              </p>
            ) : null}
          </section>
        )}

        {activeSection === "home" && (
          <section aria-label="Voyages" className="grid gap-5">
            <div className="flex gap-2">
              {(["Open", "Closed"] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setVoyageStatus(status)}
                  aria-pressed={voyageStatus === status}
                  className={`min-h-11 px-5 font-semibold ${
                    voyageStatus === status
                      ? "bg-sky-800 text-white"
                      : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {status} Voyages
                </button>
              ))}
            </div>

            {voyageListError && (
              <p role="alert" className="border border-red-200 bg-red-50 p-3 text-red-800">
                {voyageListError}
              </p>
            )}

            {loadingVoyages ? (
              <p role="status" className="py-4 text-slate-600">Loading voyages...</p>
            ) : !voyageListError && voyages.length === 0 ? (
              <p className="border border-slate-200 bg-white p-6 text-slate-600">
                No {voyageStatus.toLowerCase()} voyages found.
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {voyages.map((voyage) => (
                  <article
                    key={voyage.id}
                    className="border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <h2 className="text-lg font-bold">{voyage.voyageNumber}</h2>
                    <p className="mt-1 text-sm text-slate-600">{voyage.status}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link
                        href={`/vessels/adhbhut/monthly-mis-data/voyages/${encodeURIComponent(voyage.voyageNumber)}`}
                        className="inline-grid min-h-10 place-items-center bg-sky-800 px-4 font-semibold text-white hover:bg-sky-700"
                      >
                        Know More
                      </Link>

                      <button
                        type="button"
                        onClick={() => void deleteVoyage(voyage)}
                        disabled={deletingVoyageId === voyage.id}
                        className="min-h-10 border border-red-300 px-4 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                      >
                        {deletingVoyageId === voyage.id ? "Deleting..." : "Delete"}
                      </button>
                    </div>

                    {voyage.status === "Closed" && voyage.summary && (
                      <div className="mt-4 grid gap-2 text-sm text-slate-700">
                        <p>
                          <span className="font-semibold">Port path:</span>{" "}
                          {voyage.summary.ports.length
                            ? voyage.summary.ports.join(" → ")
                            : "No ports recorded"}
                        </p>
                        <p>
                          <span className="font-semibold">Products:</span>{" "}
                          {voyage.summary.products.length
                            ? voyage.summary.products.join(", ")
                            : "No products recorded"}
                        </p>
                        <p>
                          <span className="font-semibold">Voyage start:</span>{" "}
                          {formatDateOnly(voyage.summary.startDate)}
                        </p>
                        <p>
                          <span className="font-semibold">Voyage end:</span>{" "}
                          {formatDateOnly(voyage.summary.endDate)}
                        </p>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {addOpen && (
        <Modal title="Add Product" onClose={() => setAddOpen(false)}>
          <form onSubmit={addProduct} className="grid gap-5">
            <div>
              <label
                htmlFor="product-name"
                className="mb-1 block text-sm font-semibold"
              >
                Product Name
              </label>
              <input
                id="product-name"
                value={productName}
                onChange={(event) => setProductName(event.target.value)}
                maxLength={100}
                required
                autoFocus
                placeholder="Enter product name"
                className="min-h-11 w-full border border-slate-300 px-3 outline-none focus:border-sky-700"
              />
              <p className="mt-1 text-xs text-slate-500">
                Spaces are removed and the name is saved in uppercase.
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold">
                Product Description
              </label>
              <RichTextEditor
                value={newDescription}
                onChange={setNewDescription}
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                disabled={saving}
                className="min-h-10 border border-slate-300 px-4 font-semibold hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !productName.trim()}
                className="min-h-10 bg-sky-800 px-4 font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {saving ? "Adding..." : "Add Product"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {selectedProduct && (
        <Modal
          title={selectedProduct.name}
          onClose={() => {
            setSelectedProduct(null);
            setEditingDescription(false);
          }}
        >
          <h3 className="mb-2 text-sm font-semibold text-slate-700">
            Product Description
          </h3>

          <RichTextEditor
            key={`${selectedProduct.id}-${editingDescription ? "edit" : "view"}`}
            value={
              editingDescription
                ? editedDescription
                : selectedProduct.description
            }
            onChange={editingDescription ? setEditedDescription : undefined}
            readOnly={!editingDescription}
          />

          <div className="mt-5 flex flex-wrap justify-end gap-2">
            {editingDescription ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditedDescription(selectedProduct.description);
                    setEditingDescription(false);
                    setError("");
                  }}
                  disabled={saving}
                  className="min-h-10 border border-slate-300 px-4 font-semibold hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void saveDescription()}
                  disabled={saving}
                  className="min-h-10 bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={startEditingDescription}
                className="inline-flex min-h-10 items-center gap-2 bg-sky-800 px-4 font-semibold text-white hover:bg-sky-700"
              >
                <Pencil size={16} />
                Edit Description
              </button>
            )}
          </div>
        </Modal>
      )}

      {voyageOpen && (
        <Modal
          title="Create Voyage Number"
          onClose={() => {
            if (!savingVoyage) setVoyageOpen(false);
          }}
        >
          <form onSubmit={createVoyage} className="grid gap-5">
            <div>
              <label
                htmlFor="voyage-number"
                className="mb-1 block text-sm font-semibold"
              >
                Voyage Number
              </label>
              <input
                id="voyage-number"
                value={voyageNumber}
                onChange={(event) => setVoyageNumber(event.target.value)}
                maxLength={100}
                required
                autoFocus
                placeholder="Enter voyage number"
                className="min-h-11 w-full border border-slate-300 px-3 outline-none focus:border-sky-700"
              />
              <p className="mt-1 text-sm text-slate-500">
                The voyage will be saved with status Open.
              </p>
            </div>

            {voyageError && (
              <p role="alert" className="border border-red-200 bg-red-50 p-3 text-red-800">
                {voyageError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVoyageOpen(false)}
                disabled={savingVoyage}
                className="min-h-10 border border-slate-300 px-4 font-semibold hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingVoyage || !voyageNumber.trim()}
                className="min-h-10 bg-sky-800 px-4 font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {savingVoyage ? "Saving..." : "Save Voyage"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {csvPopup && (
        <Modal
          title={`Upload ${csvPopup}`}
          onClose={() => {
            setCsvPopup(null);
            setCsvFile(null);
          }}
        >
          <div className="grid gap-4">
            <div>
              <label
                htmlFor="sheet-csv"
                className="mb-1 block text-sm font-semibold"
              >
                Select CSV file
              </label>
              <input
                id="sheet-csv"
                type="file"
                accept=".csv,text/csv"
                onChange={(event) => setCsvFile(event.target.files?.[0] ?? null)}
                className="min-h-11 w-full border border-slate-300 bg-white p-2"
              />
            </div>

            {csvFile && (
              <p className="text-sm text-slate-700">
                Selected: {csvFile.name}
              </p>
            )}

            <p className="text-sm text-slate-500">
              File selection only for now. Upload processing will be added later.
            </p>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setCsvPopup(null);
                  setCsvFile(null);
                }}
                className="min-h-10 bg-sky-800 px-4 font-semibold text-white hover:bg-sky-700"
              >
                Done
              </button>
            </div>
          </div>
        </Modal>
      )}
    </main>
  );
}

type CsvPopupKind = "ACM Sheet" | "Cost Per MT Sheet";

type VoyageStatus = "Open" | "Closed";

type Voyage = {
  id: string;
  voyageNumber: string;
  status: VoyageStatus;
  summary?: {
    ports: string[];
    products: string[];
    startDate: string | null;
    endDate: string | null;
  };
};

function formatDateOnly(date: string | null | undefined): string {
  if (!date) return "—";

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : date;
}