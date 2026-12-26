import { useState } from "react";
import { Linking } from "react-native";

import type { ScheduleEntry } from "../../app/appModel";
import { Text } from "../../i18n";
import { ActionButton } from "../../ui/ActionButton";

function calendarTime(date: Date) {
  return date.toISOString().replace(/[-:]|\.\d{3}/g, "");
}

export function MeetingCalendarLink({ entry }: { entry: ScheduleEntry }) {
  const [failed, setFailed] = useState(false);
  if (entry.recordType !== "meeting" || !entry.startDateTime.includes("T") || !entry.endAt?.includes("T")) return null;
  const start = new Date(entry.startDateTime);
  const end = new Date(entry.endAt);
  if (!(end > start)) return null;

  function openCalendar() {
    setFailed(false);
    const dates = calendarTime(start) + "%2F" + calendarTime(end);
    const location = entry.location ? "&location=" + encodeURIComponent(entry.location) : "";
    const url = "https://calendar.google.com/calendar/render?action=TEMPLATE&dates=" + dates +
      "&text=" + encodeURIComponent(entry.title) + location;
    void Linking.openURL(url).catch(() => setFailed(true));
  }

  return <>
    <ActionButton variant="quick" responsiveStyles={{}} accessibilityRole="link" onPress={openCalendar}>
      Add to Google Calendar
    </ActionButton>
    {failed && <Text accessibilityRole="alert">Cannot open Google Calendar.</Text>}
  </>;
}
