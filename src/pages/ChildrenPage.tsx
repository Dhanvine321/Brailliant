import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Pencil, Trash2, UserPlus, Users } from "lucide-react";
import type { Child } from "../api/types";
import { useChildren } from "../context/ChildrenContext";
import { PageHeader } from "../components/ui/PageHeader";
import { Button } from "../components/ui/Button";
import { Avatar } from "../components/ui/Avatar";
import { Card } from "../components/ui/Card";
import { ConfirmDialog, Drawer } from "../components/ui/Dialog";
import { EmptyState, ErrorState, LoadingState } from "../components/ui/States";
import { ChildForm } from "../components/children/ChildForm";
import { avatarColorName } from "../lib/avatarColors";
import { errorMessage } from "../hooks/useAsync";

type Editing = { mode: "add" } | { mode: "edit"; child: Child } | null;

export function ChildrenPage() {
  const { list, status, error, reload, createChild, updateChild, deleteChild } = useChildren();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState<Editing>(null);
  const [removing, setRemoving] = useState<Child | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; childId?: string } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // "Add child" from the child switcher lands here with ?add=1.
  useEffect(() => {
    if (params.get("add") === "1") {
      setEditing({ mode: "add" });
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  const openAdd = () => {
    setMessage(null);
    setEditing({ mode: "add" });
  };

  return (
    <>
      <PageHeader
        title="Children"
        description="Add, edit or remove the children you support."
        docTitle="Children"
        actions={
          <Button variant="primary" size="lg" onClick={openAdd} icon={<UserPlus className="size-5" aria-hidden />}>
            Add child
          </Button>
        }
      />

      <div className="space-y-4">
        {message && (
          <p role="status" className="flex flex-wrap items-center gap-2 rounded-2xl bg-green-50 p-4 font-bold text-green-900 ring-1 ring-green-200">
            <CheckCircle2 className="size-5" aria-hidden />
            {message.text}
            {message.childId && (
              <Link to={`/child/${message.childId}`} className="ml-2 underline underline-offset-2">
                Go to their overview
              </Link>
            )}
          </p>
        )}
        {actionError && <ErrorState title="That didn't work" message={actionError} headingLevel={2} />}

        {status === "loading" && list.length === 0 && <LoadingState label="Loading children…" />}
        {status === "error" && (
          <ErrorState title="We couldn't load your children" message={error?.message ?? ""} onRetry={reload} headingLevel={2} />
        )}
        {status === "success" && list.length === 0 && (
          <EmptyState
            icon={<Users className="size-10" />}
            title="No children yet"
            headingLevel={2}
            action={
              <Button variant="primary" onClick={openAdd} icon={<UserPlus className="size-5" aria-hidden />}>
                Add your first child
              </Button>
            }
          >
            Add a child to start sessions and follow their braille progress.
          </EmptyState>
        )}

        {list.length > 0 && (
          <Card bodyClassName="p-0">
            <table className="w-full text-left">
              <caption className="sr-only">Your children</caption>
              <thead className="border-b border-slate-200 text-slate-700">
                <tr>
                  <th scope="col" className="px-6 py-3 font-bold">Child</th>
                  <th scope="col" className="px-6 py-3 font-bold">Age</th>
                  <th scope="col" className="px-6 py-3 font-bold">Avatar colour</th>
                  <th scope="col" className="px-6 py-3 font-bold">Added</th>
                  <th scope="col" className="px-6 py-3 text-right font-bold">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.map((child) => (
                  <tr key={child.id} className="border-b border-slate-100 last:border-0">
                    <th scope="row" className="px-6 py-4 font-normal">
                      <Link to={`/child/${child.id}`} className="flex items-center gap-3 rounded-lg font-bold text-slate-900 hover:underline">
                        <Avatar child={child} />
                        {child.name}
                      </Link>
                    </th>
                    <td className="px-6 py-4 tabular-nums">{child.age}</td>
                    <td className="px-6 py-4">
                      <span className="flex items-center gap-2">
                        <span className="size-4 rounded-full" style={{ backgroundColor: child.avatarColor }} aria-hidden />
                        {avatarColorName(child.avatarColor)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-700">
                      {new Date(child.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<Pencil className="size-4" aria-hidden />}
                          aria-label={`Edit ${child.name}`}
                          onClick={() => {
                            setMessage(null);
                            setEditing({ mode: "edit", child });
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-red-700 hover:bg-red-50"
                          icon={<Trash2 className="size-4" aria-hidden />}
                          aria-label={`Remove ${child.name}`}
                          onClick={() => setRemoving(child)}
                        >
                          Remove
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </div>

      <Drawer
        open={editing != null}
        onClose={() => setEditing(null)}
        title={editing?.mode === "edit" ? `Edit ${editing.child.name}` : "Add a child"}
      >
        {editing && (
          <ChildForm
            key={editing.mode === "edit" ? editing.child.id : "new"}
            initial={editing.mode === "edit" ? editing.child : undefined}
            submitLabel={editing.mode === "edit" ? "Save changes" : "Add child"}
            onCancel={() => setEditing(null)}
            onSubmit={async (input) => {
              if (editing.mode === "edit") {
                const child = await updateChild(editing.child.id, input);
                setMessage({ text: `Saved changes to ${child.name}.` });
              } else {
                const child = await createChild(input);
                setMessage({ text: `Added ${child.name}.`, childId: child.id });
              }
              setEditing(null);
            }}
          />
        )}
      </Drawer>

      <ConfirmDialog
        open={removing != null}
        title={`Remove ${removing?.name ?? ""}?`}
        confirmLabel="Remove child"
        busy={removeBusy}
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          setRemoveBusy(true);
          setActionError(null);
          try {
            await deleteChild(removing.id);
            setMessage({ text: `Removed ${removing.name}.` });
          } catch (e) {
            setActionError(errorMessage(e));
          } finally {
            setRemoveBusy(false);
            setRemoving(null);
          }
        }}
      >
        This deletes {removing?.name}'s progress, word lists and settings. It can't be undone.
      </ConfirmDialog>
    </>
  );
}
