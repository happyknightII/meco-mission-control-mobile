import { useState } from "react";
import { mentionedTask, noteMinutes, suggestedAction } from "../../../contracts/platform/workNote";
import type { Task } from "../../types/domain";
import { Text } from "../../i18n";
import type { workLogActions } from "./workLogActions";
import type { PendingWorkLogDraft, WorkLogFollowUp } from "../../services/workLogDraftSync";
import { WorkPhotoCapture } from "./WorkPhotoCapture";
import { Callout } from "../../ui/Callout";
import { ActionButton } from "../../ui/ActionButton";
import { ParticipantField, ToggleField } from "../../ui/editorFieldWidgets";
import type { Dispatch, SetStateAction } from "react";
import { View } from "react-native";

import { WORKLOG_TEMPLATE_OPTIONS } from "../../ui/constants";
import { styles } from "../../ui/styles";
import type { EditorMode, Option, WorkLogDraft } from "../../ui/types";
import { DropdownField, EditorModal, ModalField } from "../../ui/ui";
import type { ResponsiveScreenStyles } from "../../screens/types";

type WorkLogEditorModalProps = {
  appResponsiveStyles: Pick<
    ResponsiveScreenStyles,
    "calloutBody" | "calloutBox" | "calloutTitle" | "quickActionButton" | "quickActionButtonLabel"
  >;
  deleteWorkLogDraft: () => void;
  onCancel: () => void;
  onSave: (uri?: string, remove?: boolean, followUp?: WorkLogFollowUp) => Promise<void>;
  actions: ReturnType<typeof workLogActions>;
  attachment?: PendingWorkLogDraft;
  syncedPhoto?: string;
  setWorkLogDraft: Dispatch<SetStateAction<WorkLogDraft>>;
  setWorkLogError: (value: string | null) => void;
  tasks: Task[];
  memberOptions: Option[];
  workLogDraft: WorkLogDraft;
  workLogEditorMode: EditorMode | null;
  workLogError: string | null;
};

export function WorkLogEditorModal({
  appResponsiveStyles,
  attachment,
  actions,
  syncedPhoto,
  deleteWorkLogDraft,
  onCancel,
  onSave,
  setWorkLogDraft,
  setWorkLogError,
  tasks,
  memberOptions,
  workLogDraft,
  workLogEditorMode,
  workLogError,
}: WorkLogEditorModalProps) {
  const [showDetails, setShowDetails] = useState(!workLogDraft.participantIdsText);
  const [showExtras, setShowExtras] = useState(false);
  const compact = workLogEditorMode === "create" && !showDetails;
  const task = compact && tasks.find(item => item.id === workLogDraft.taskId);
  const participant = compact && memberOptions.find(option => option.id === workLogDraft.participantIdsText);
  const [capture, setCapture] = useState<string>();
  const [removed, setRemoved] = useState(false);
  const [followUp, setFollowUp] = useState(attachment?.payload.followUp);
  const changeFollowUp = (next?: WorkLogFollowUp) => {
    setWorkLogError(null);
    setFollowUp(next);
  };
  const selectTask = (taskId: string) => {
    if (taskId !== workLogDraft.taskId) changeFollowUp();
    setWorkLogDraft(current => ({ ...current, taskId }));
  };
  const setMinutes = (minutes: string) => {
    setWorkLogError(null);
    setWorkLogDraft(current => ({ ...current, minutes }));
  };
  const note = workLogEditorMode === "create" ? workLogDraft.notes.trim() : "";
  const minutesHint = note && !workLogDraft.minutes && noteMinutes(note);
  const taskHint = note && !workLogDraft.taskId && mentionedTask(note, tasks);
  const actionAvailable = (kind: WorkLogFollowUp["kind"]) => !!actions?.options.some(option => option.id === kind);
  const hint = note && actions && !followUp && suggestedAction(note, actionAvailable("qa"), actionAvailable("task"));
  const actionLabel = hint === "both" ? "Request QA and flag missing parts" : actions?.options.find(option => option.id === hint)?.name;
  const chooseAction = (kind: string) => {
    if (kind === followUp?.kind) return;
    const next = note.match(/\b(?:next(?: step)?|todo|follow[ -]?up)\s*[:–-]\s*([^\n]+)/i);
    if (kind === "both") changeFollowUp({ kind: "qa", mentorId: "", parts: true });
    else if (kind === "qa") changeFollowUp({ kind, mentorId: "" });
    else if (kind === "task") changeFollowUp({ kind, title: next?.[1].trim().slice(0, 100) ?? "" });
    else changeFollowUp(kind === "help" || kind === "parts" ? { kind } : undefined);
  };
  const uploadedPhoto = attachment?.payload.photoUrl || syncedPhoto;
  const uploading = capture || (!removed && attachment?.localPhoto);
  const save = () => {
    if (followUp) {
      if (!actions || !actionAvailable(followUp.kind)) {
        return setWorkLogError("This follow-up is unavailable. Choose another action or save the log only.");
      }
      if (workLogDraft.notes.trim().length < 2) return setWorkLogError("Add a note of at least two characters.");
      if (followUp.kind === "qa" && !actions.mentors.some(mentor => mentor.id === followUp.mentorId)) {
        return setWorkLogError("Choose an active mentor for QA.");
      }
      if (followUp.kind === "task" && followUp.title.trim().length < 3) {
        return setWorkLogError("Enter a task title of at least three characters.");
      }
    }
    return onSave(capture, removed, followUp?.kind === "task" ? { kind: "task", title: followUp.title.trim() } : followUp);
  };
  const saveLabel = followUp?.kind === "qa" ? (followUp.parts ? "Log + QA + parts" : "Log & request QA")
    : followUp?.kind === "parts" ? "Log & flag parts" : followUp?.kind === "help" ? "Log & ask for help"
    : followUp?.kind === "task" ? "Log & create task" : uploading ? "Save & upload photo"
    : workLogEditorMode === "edit" ? "Update work log" : "Create work log";
  return (
    <EditorModal
      onCancel={onCancel}
      onDelete={workLogEditorMode === "edit" ? deleteWorkLogDraft : undefined}
      onSave={save}
      saveLabel={saveLabel}
      title={workLogEditorMode === "edit" ? "Edit work log" : "Create work log"}
      visible={Boolean(workLogEditorMode)}
    >
      {workLogError ? (
        <Callout
          body={workLogError}
          title="Check this work log"
          responsiveStyles={appResponsiveStyles}
        />
      ) : null}
      <ModalField
        label="Notes"
        multiline
        onChangeText={(value) => {
          setWorkLogError(null);
          setWorkLogDraft((current) => ({ ...current, notes: value }));
        }}
        placeholder="What changed? What should happen next?"
        value={workLogDraft.notes}
      />
      {(minutesHint || taskHint || hint) ? (
        <View style={styles.quickActionRow}>
          {minutesHint ? <ActionButton variant="quick" responsiveStyles={appResponsiveStyles} onPress={() => setMinutes(minutesHint)}>
            {`Use ${minutesHint} min`}
          </ActionButton> : null}
          {taskHint ? <ActionButton variant="quick" responsiveStyles={appResponsiveStyles} onPress={() => selectTask(taskHint.id)}>
            {`Use task · ${taskHint.title}`}
          </ActionButton> : null}
          {hint && actionLabel ? <ActionButton variant="quick" responsiveStyles={appResponsiveStyles} onPress={() => chooseAction(hint)}>
            {`Suggested · ${actionLabel}`}
          </ActionButton> : null}
        </View>
      ) : null}
      <ModalField
        label="Minutes"
        keyboardType="decimal-pad"
        onChangeText={setMinutes}
        placeholder="Enter minutes or choose below"
        value={workLogDraft.minutes}
      />
      <View style={styles.quickActionRow}>
        {[5, 10, 15, 30, 60].map(minutes => (
          <ActionButton
            key={minutes}
            onPress={() => setMinutes(String(minutes))}
            variant="quick"
            responsiveStyles={appResponsiveStyles}
          >
            {`${minutes} min`}
          </ActionButton>
        ))}
      </View>
      {workLogEditorMode && (!task || !participant) && (
        <DropdownField
          clearLabel="No task"
          label="Task"
          onChange={selectTask}
          options={tasks.map(item => ({ id: item.id, name: item.title }))}
          placeholder="Select task"
          value={workLogDraft.taskId}
        />
      )}
      {participant ? (
        <ActionButton variant="quick" responsiveStyles={appResponsiveStyles} onPress={() => setShowDetails(true)}>
          {`${task ? task.title + " · " : ""}${participant.name} · ${workLogDraft.date} · Edit details`}
        </ActionButton>
      ) : <>
        <ModalField
          label="Date (YYYY-MM-DD)"
          onChangeText={(value) => {
            setWorkLogError(null);
            setWorkLogDraft((current) => ({ ...current, date: value }));
          }}
          placeholder="2026-04-24"
          value={workLogDraft.date}
        />
        <ParticipantField
          options={memberOptions}
          value={workLogDraft.participantIdsText}
          onChange={(value) => {
            setWorkLogDraft((current) => ({ ...current, participantIdsText: value }));
            setWorkLogError(null);
          }}
        />
      </>}
      {(workLogEditorMode === "create" || attachment) && (actions || followUp) && <>
        <DropdownField label="Follow-up" clearLabel="Log only" placeholder="Action unavailable"
          options={actions?.options ?? []} value={followUp?.kind ?? ""}
          onChange={chooseAction}
        />
        {followUp?.kind === "qa" && <>
          <DropdownField label="QA mentor" options={actions?.mentors ?? []}
            value={followUp.mentorId} onChange={mentorId => changeFollowUp({ ...followUp, mentorId })} />
          <ToggleField label="Also flag missing parts" role="checkbox" value={!!followUp.parts}
            onToggle={checked => changeFollowUp({ kind: "qa", mentorId: followUp.mentorId, ...(checked && { parts: true as const }) })} />
        </>}
        {(followUp?.kind === "parts" || (followUp?.kind === "qa" && followUp.parts)) && (
          <Text>List missing parts in Notes. This asks for help without placing an order.</Text>
        )}
        {followUp?.kind === "task" && <ModalField label="Follow-up title" placeholder="What needs doing?" value={followUp.title}
          onChangeText={title => changeFollowUp({ kind: "task", title })} />}
      </>}
      {workLogEditorMode === "create" && !showExtras ? (
        <ActionButton variant="quick" responsiveStyles={appResponsiveStyles} onPress={() => setShowExtras(true)}>
          Templates and photo
        </ActionButton>
      ) : <>
        {workLogEditorMode === "create" && <WorkPhotoCapture uri={capture} change={setCapture} />}
        <View style={styles.quickActionRow}>
          {WORKLOG_TEMPLATE_OPTIONS.map((template) => (
            <ActionButton
              key={template.id}
              onPress={() => {
                setWorkLogError(null);
                setWorkLogDraft((current) => ({
                  ...current,
                  notes: current.notes.trim()
                    ? `${current.notes.trim()}\n\n${template.notes}`
                    : template.notes,
                }));
              }}
              variant="quick"
              responsiveStyles={appResponsiveStyles}
            >
              {template.name}
            </ActionButton>
          ))}
        </View>
      </>}
      {!removed && (attachment?.localPhoto || uploadedPhoto) && (
        <ActionButton variant="quick" responsiveStyles={{}} onPress={() => setRemoved(true)}>
          {attachment?.localPhoto ? "Remove queued photo" : "Unlink uploaded photo"}
        </ActionButton>
      )}
      {removed && uploadedPhoto && <Text>Unlinking keeps the uploaded file in team storage.</Text>}
      {uploading && <Text>Uploads when online. Anyone with the photo link can view it. Keep people and private details out of frame.</Text>}
    </EditorModal>
  );
}
