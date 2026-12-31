"use client";
import { findByName, newId } from "@/lib/data";
import { commit, getData } from "@/lib/store";
import { Data, Product } from "@/lib/types";
import FormDialog from "./FormDialog";

export default function ProductForm({ data, id, onClose }: { data: Data; id?: string; onClose: () => void }) {
  const old = data.products.find((p) => p.id === id);

  function save(form: FormData) {
    const get = (k: string) => String(form.get(k) ?? "").trim();
    const name = get("name");
    if (!name) return "Enter a name.";
    if (findByName(getData().products, name).some((p) => p.id !== old?.id)) return "A product with that name already exists.";
    const number = (k: string) => (get(k) === "" ? null : Number(get(k)));
    const [price, stock, low] = [number("price"), number("stock"), number("low")];
    if ([price, stock, low].some((n) => n !== null && !Number.isFinite(n))) return "Enter numbers only.";
    if ((price ?? 0) < 0 || (low ?? 0) < 0) return "Price and low-stock level cannot be below zero.";
    const record: Product = { id: old?.id ?? newId(), name, price, stock, low: stock === null ? null : low };
    return commit([{ op: "save", kind: "product", record }]) ? "" : "That could not be saved.";
  }

  const remove = () => !!old && confirm(`Delete "${old.name}"? Invoices keep their lines. This cannot be undone.`) && commit([{ op: "delete", kind: "product", id: old.id }]);

  return (
    <FormDialog title={old ? "Edit product" : "Add product"} save={save} remove={old && remove} onClose={onClose}>
      <label>
        Name
        <input name="name" defaultValue={old?.name} maxLength={200} />
      </label>
      <label>
        Price ({data.currency})
        <input name="price" type="number" min="0" step="any" defaultValue={old?.price ?? ""} />
      </label>
      <label>
        Quantity in stock
        <input name="stock" type="number" step="any" defaultValue={old?.stock ?? ""} />
      </label>
      <p className="muted">Leave stock empty for a service.</p>
      <label>
        Warn me when stock is at or below
        <input name="low" type="number" min="0" step="any" defaultValue={old?.low ?? ""} />
      </label>
    </FormDialog>
  );
}
