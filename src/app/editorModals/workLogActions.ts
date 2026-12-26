import { eligibleTaskMentors, isMemberInProjectSeason } from "../../data/taskPeople";
import { isTaskBlocked } from "../../data/taskReadiness";
import type { Member, MemberRole, QaRequest, Task } from "../../types/domain";
import type { Option } from "../../ui/types";
import { isActiveQaRequest } from "../appModel";

export function workLogActions(task: Task, seasonId: string | undefined, actor: Member | null,
  members: Member[], reviews: QaRequest[], sessionRole: MemberRole | undefined) {
  if (!actor || !isMemberInProjectSeason(actor, seasonId)) return null;
  const role = sessionRole ?? actor.role;
  const leaders = ["lead", "mentor", "admin"];
  const canPlan = leaders.includes(role) && leaders.includes(actor.role);
  const assigned = role === "student" && actor.role === "student" && (task.ownerId === actor.id || task.assigneeIds.includes(actor.id));
  if (!canPlan && !assigned) return null;

  const options: Option[] = [{ id: "help", name: "Ask for help" }, { id: "parts", name: "Flag missing parts" }];
  const canRequestQa = task.status === "in-progress" && !isTaskBlocked(task) &&
    !reviews.some(review => isActiveQaRequest(review) && review.targetRefs.some(ref => ref.kind === "task" && ref.id === task.id));
  const mentors = canRequestQa ? eligibleTaskMentors(members, seasonId) : [];
  if (mentors.length) options.push({ id: "qa", name: "Request QA" });
  if (canPlan) options.push({ id: "task", name: "Create follow-up task" });
  return { options, mentors };
}
