"use client";

import { useState, useEffect, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card/Card";
import { Button } from "@/components/ui/Button/Button";
import { Input } from "@/components/ui/Input/Input";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/Table/Table";
import { API_URL } from "@/lib/api";

interface FundType {
  id: number;
  name: string;
  description: string;
}

export default function FundTypesPage() {
  const router = useRouter();
  const [fundTypes, setFundTypes] = useState<FundType[]>([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    const raw = localStorage.getItem("user");
    if (!raw) { router.push("/login"); return; }
    const user = JSON.parse(raw);
    if (user.role !== "government") { router.push("/beneficiary"); return; }
    fetchFundTypes();
  }, [router]);

  function fetchFundTypes() {
    fetch(`${API_URL}/fund-types`)
      .then((r) => r.json())
      .then(setFundTypes)
      .finally(() => setLoading(false));
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    setSubmitting(true);

    const res = await fetch(`${API_URL}/fund-types`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description }),
    });

    const data = await res.json();
    setSubmitting(false);

    if (res.ok) {
      setMessage(`Created fund type "${data.name}"`);
      setName("");
      setDescription("");
      fetchFundTypes();
    } else {
      setMessage(`Error: ${data.detail}`);
    }
  }

  async function handleUpdate(id: number) {
    setSavingEdit(true);
    const res = await fetch(`${API_URL}/fund-types/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: editName, description: editDesc }),
    });

    const data = await res.json();
    setSavingEdit(false);

    if (res.ok) {
      setEditingId(null);
      fetchFundTypes();
    } else {
      setMessage(`Error: ${data.detail}`);
    }
  }

  async function handleDelete(id: number, ftName: string) {
    if (!confirm(`Delete fund type "${ftName}"?`)) return;

    const res = await fetch(`${API_URL}/fund-types/${id}`, { method: "DELETE" });
    const data = await res.json();

    if (res.ok) {
      setMessage(`Deleted "${ftName}"`);
      fetchFundTypes();
    } else {
      setMessage(`Error: ${data.detail}`);
    }
  }

  if (loading) return <div style={{ textAlign: "center", padding: "4rem", color: "var(--text-secondary)" }}>Loading...</div>;

  return (
    <div className="tf-page">
      <div className="tf-header">
        <div className="tf-header-left">
          <h1 className="tf-title">Fund Type Management</h1>
          <p className="tf-subtitle">Define programmable subsidy categories enforced by smart contract & rules engine</p>
        </div>
        <span className="tf-pill tf-pill-cyan">{fundTypes.length} Categories</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "1.5rem", alignItems: "start" }}>
        <Card>
          <CardHeader>
            <CardTitle>Create Fund Type</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} style={{ display: "flex", flexDirection: "column", gap: "1.15rem" }}>
              <Input
                label="Category Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="e.g. Food, Medicine, Education"
              />
              <Input
                label="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional purpose description"
              />
              <Button type="submit" fullWidth disabled={submitting}>
                {submitting ? "Creating..." : "Create Fund Type"}
              </Button>
            </form>
            {message && (
              <p style={{ marginTop: "1rem", padding: "0.75rem 1rem", borderRadius: "var(--radius-md)",
                background: message.startsWith("Error") ? "rgba(248, 113, 113, 0.15)" : "rgba(52, 211, 153, 0.15)",
                border: message.startsWith("Error") ? "1px solid rgba(248, 113, 113, 0.3)" : "1px solid rgba(52, 211, 153, 0.3)",
                color: message.startsWith("Error") ? "var(--accent-danger)" : "var(--accent-success)" }}>
                {message}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Existing Fund Types ({fundTypes.length})</CardTitle>
          </CardHeader>
          <CardContent style={{ padding: 0 }}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fundTypes.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} style={{ textAlign: "center", color: "var(--text-secondary)", padding: "2rem" }}>
                      No fund types created yet
                    </TableCell>
                  </TableRow>
                ) : (
                  fundTypes.map((ft) => (
                    <TableRow key={ft.id}>
                      <TableCell style={{ color: "var(--text-secondary)", fontWeight: 600 }}>#{ft.id}</TableCell>
                      <TableCell style={{ fontWeight: 500 }}>
                        {editingId === ft.id ? (
                          <input
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            style={{ padding: "0.45rem 0.65rem", borderRadius: "8px", background: "#FFFFFF", border: "1px solid #E4E2DC", color: "#11181C", fontSize: "0.9rem", outline: "none", fontFamily: "var(--font-family)" }}
                          />
                        ) : (
                          ft.name
                        )}
                      </TableCell>
                      <TableCell style={{ color: "var(--text-secondary)", maxWidth: "260px" }}>
                        {editingId === ft.id ? (
                          <input
                            value={editDesc}
                            onChange={(e) => setEditDesc(e.target.value)}
                            style={{ width: "100%", padding: "0.45rem 0.65rem", borderRadius: "8px", background: "#FFFFFF", border: "1px solid #E4E2DC", color: "#11181C", fontSize: "0.9rem", outline: "none", fontFamily: "var(--font-family)" }}
                          />
                        ) : (
                          ft.description || "—"
                        )}
                      </TableCell>
                      <TableCell>
                        <div style={{ display: "flex", gap: "0.5rem" }}>
                          {editingId === ft.id ? (
                            <>
                              <Button onClick={() => handleUpdate(ft.id)} disabled={savingEdit} style={{ padding: "0.4rem 0.85rem", fontSize: "0.8rem" }}>
                                {savingEdit ? "Saving..." : "Save"}
                              </Button>
                              <Button variant="secondary" onClick={() => setEditingId(null)} style={{ padding: "0.4rem 0.85rem", fontSize: "0.8rem" }}>
                                Cancel
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button
                                variant="secondary"
                                onClick={() => { setEditingId(ft.id); setEditName(ft.name); setEditDesc(ft.description); }}
                                style={{ padding: "0.4rem 0.85rem", fontSize: "0.8rem" }}
                              >
                                Edit
                              </Button>
                              <Button
                                variant="danger"
                                onClick={() => handleDelete(ft.id, ft.name)}
                                style={{ padding: "0.4rem 0.85rem", fontSize: "0.8rem" }}
                              >
                                Delete
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
