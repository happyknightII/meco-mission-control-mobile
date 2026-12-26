import { useEditorDraft } from "./useEditorDraft";
import { buildSubsystemDraft, splitList } from "../../ui/helpers";
import type { Member, Subsystem } from "../../types/domain";

type Inputs = {
  members: Member[];
  mutate: (path: string, init: RequestInit) => Promise<boolean>;
};

export function useSubsystemEditor({ members, mutate }: Inputs) {
  const { view: editor, open: openDraft, setError, complete } = useEditorDraft(buildSubsystemDraft);
  const open = (seed?: Subsystem) => openDraft(
    buildSubsystemDraft(seed), seed?.id,
  );
  const mentors = splitList(editor.draft.mentorIdsText);
  const mentorOptions = members.filter(member => member.role === "mentor").map(({ id, name }) => ({ id, name }));
  for (const id of mentors) {
    if (!mentorOptions.some(member => member.id === id)) mentorOptions.push({ id, name: "Unavailable mentor · " + id });
  }
  const save = async () => {
    const name = editor.draft.name.trim();
    const description = editor.draft.description.trim();
    const engineer = editor.draft.responsibleEngineerId || null;
    if (name.length < 2 || description.length < 3) {
      setError("Enter a name of at least two characters and a description of at least three.");
      return;
    }
    if ((engineer && !members.some(member => member.id === engineer)) ||
      mentors.some(id => !members.some(member => member.id === id && member.role === "mentor"))) {
      setError("Review unavailable subsystem assignments before saving.");
      return;
    }

    const payload = {
      name,
      description,
      ...(editor.id ? {} : { parentSubsystemId: null }),
      responsibleEngineerId: engineer,
      mentorIds: mentors,
    };

    const isEdit = editor.id;
    const ok = await mutate(
      isEdit ? `/api/subsystems/${editor.id}` : "/api/subsystems",
      {
        method: isEdit ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      },
    );

    complete(ok, "Could not confirm the subsystem was saved. Your draft is still here.");
  };

  const remove = async () => {
    if (!editor.id) {
      return;
    }

    const ok = await mutate(`/api/subsystems/${editor.id}`, {
      method: "DELETE",
    });

    complete(ok, "Could not confirm the subsystem was deleted.");
  };

  return { ...editor, open, save, remove, mentorOptions };
}
