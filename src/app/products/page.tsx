"use client";
import { Package, Plus, Search, TriangleAlert } from "lucide-react";
import { useState } from "react";
import Empty from "@/components/Empty";
import NotReady from "@/components/NotReady";
import Pager from "@/components/Pager";
import ProductForm from "@/components/ProductForm";
import { money } from "@/lib/data";
import { pageOf } from "@/lib/paging";
import { isLow, lowStock, PRODUCT_FILTERS, ProductFilter, productsIn } from "@/lib/products";
import { useData } from "@/lib/store";

export default function Products() {
  const data = useData();
  const [filter, setFilter] = useState<ProductFilter>("All");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<{ id?: string } | null>(null);
  if (!data) return <p className="muted">Loading…</p>;
  const q = query.trim().toLowerCase();
  const found = productsIn(data, filter).filter((p) => !q || p.name.toLowerCase().includes(q));
  const shown = pageOf(found, page);
  const low = lowStock(data);
  return (
    <>
      <div className="head">
        <h1>Products</h1>
        <button className="primary" onClick={() => setEditing({})}>
          <Plus aria-hidden />
          Add product
        </button>
      </div>
      <NotReady />
      {low.length > 0 && (
        <p className="notice warn" role="status">
          <TriangleAlert aria-hidden />
          Low stock: {low.slice(0, 5).map((p) => `${p.name} (${p.stock} left)`).join(", ")}
          {low.length > 5 && ` and ${low.length - 5} more`}.
        </p>
      )}
      <div className="row toolbar">
        <span className="search">
          <Search aria-hidden />
          <input type="search" placeholder="Search products" aria-label="Search products" value={query} onChange={(e) => (setQuery(e.target.value), setPage(0))} />
        </span>
        <div className="tabs" role="group" aria-label="Show">
          {PRODUCT_FILTERS.map((f) => (
            <button key={f} aria-pressed={f === filter} onClick={() => (setFilter(f), setPage(0))}>
              {f}
            </button>
          ))}
        </div>
      </div>
      {found.length === 0 ? (
        <div className="card">
          <Empty icon={Package}>{data.products.length ? "Nothing matches." : "No products yet. Add the things or services you sell."}</Empty>
        </div>
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th className="num">Price</th>
                <th className="num">In stock</th>
                <th className="num">Warn at</th>
              </tr>
            </thead>
            <tbody>
              {shown.rows.map((p) => (
                <tr key={p.id}>
                  <td data-label="Product">
                    <button className="link name" onClick={() => setEditing({ id: p.id })}>
                      {p.name}
                    </button>
                  </td>
                  <td data-label="Price" className="num">
                    {money(p.price, data.currency)}
                  </td>
                  <td data-label="In stock" className="num">
                    {p.stock === null ? <span className="muted">Service</span> : p.stock} {isLow(p) && <span className="badge late">Low</span>}
                  </td>
                  <td data-label="Warn at" className="num">
                    {p.low ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager {...shown} go={setPage} />
      {editing && <ProductForm data={data} id={editing.id} onClose={() => setEditing(null)} />}
    </>
  );
}
