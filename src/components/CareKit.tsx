import React, { useState } from "react";
import { ActivityIndicator, Modal, Pressable, Text, View } from "react-native";
import {
  doctorVisitCalendarDays,
  doctorVisitTimeLabel,
  formatDoctorVisitDate,
  moveDoctorVisitMonth,
  parseDoctorVisitDate,
} from "../doctorVisitDateTimeHelpers";
import { TabIndicator } from "../navigationMotion";
import { addDays, endDayFor, friendlyDay, inSentence, localDay, timeFromParts, timeParts } from "../friendlyDates";
import { themeAction, themeBackground, themeBorder, themeForeground, themeSurface } from "../themeColors";
import { Button, C, Icon, S } from "../ui";

/** Shared pieces for the Care team tools, so each one looks and behaves the same way. */

const scrim = "#18163C80";
const onPurple = () => themeForeground("#FFFFFF");
const tint = () => themeSurface("#F4ECFA");

export function Summary({ title, detail, alert, children }: {
  title: string;
  detail?: string;
  alert?: string;
  children?: React.ReactNode;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text accessibilityRole="header" style={[S.title, { fontSize: 28, lineHeight: 34 }]}>{title}</Text>
      {Boolean(alert) && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
          <Icon name="alert-circle" size={18} color={C.rose} />
          <Text style={[S.h3, { flex: 1, fontSize: 15, color: C.rose }]}>{alert}</Text>
        </View>
      )}
      {Boolean(detail) && <Text style={[S.body, { fontSize: 15 }]}>{detail}</Text>}
      {children}
    </View>
  );
}

export function GroupTitle({ children, tone }: { children: React.ReactNode; tone?: "late" }) {
  return (
    <Text accessibilityRole="header" style={[S.h3, { fontSize: 15, color: tone === "late" ? C.rose : C.muted, marginBottom: -10 }]}>
      {children}
    </Text>
  );
}

/** One white panel with thin lines between its rows. */
export function List({ children, tone }: { children: React.ReactNode; tone?: "late" }) {
  const rows = React.Children.toArray(children);
  return (
    <View
      style={{
        borderRadius: 22,
        borderWidth: 1,
        borderColor: tone === "late" ? themeBorder("#F0C9D1") : C.line,
        backgroundColor: themeBackground(C.white),
        overflow: "hidden",
      }}
    >
      {rows.map((row, index) => (
        <View
          key={React.isValidElement(row) && row.key !== null ? row.key : index}
          style={{ borderTopWidth: index ? 1 : 0, borderTopColor: C.line }}
        >
          {row}
        </View>
      ))}
    </View>
  );
}

export function ListRow({ title, detail, left, right, onPress, expanded, children, label, alert }: {
  title: string;
  detail?: string;
  alert?: string;
  left?: React.ReactNode;
  right?: React.ReactNode;
  onPress?: () => void;
  /** Set when pressing the row opens more below it. */
  expanded?: boolean;
  children?: React.ReactNode;
  label?: string;
}) {
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 14, minHeight: 68 }}>
        {left}
        <Pressable
          accessibilityRole={onPress ? "button" : undefined}
          accessibilityLabel={onPress ? label ?? [title, detail, alert].filter(Boolean).join(". ") : undefined}
          accessibilityState={expanded === undefined ? undefined : { expanded }}
          disabled={!onPress}
          onPress={onPress}
          style={({ pressed }) => ({
            flex: 1,
            minHeight: 68,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            paddingVertical: 12,
            paddingLeft: left ? 12 : 2,
            paddingRight: 14,
            opacity: pressed ? 0.65 : 1,
          })}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={S.h3}>{title}</Text>
            {Boolean(detail) && <Text style={[S.body, { lineHeight: 20 }]}>{detail}</Text>}
            {Boolean(alert) && <Text style={[S.body, { lineHeight: 20, color: C.rose }]}>{alert}</Text>}
          </View>
          {right}
          {onPress && (
            <Icon
              name={expanded === undefined ? "chevron-forward" : expanded ? "chevron-up" : "chevron-down"}
              size={19}
              color={C.muted}
            />
          )}
        </Pressable>
      </View>
      {expanded !== false && children && (
        <View style={{ paddingHorizontal: 14, paddingBottom: 16, gap: 12 }}>{children}</View>
      )}
    </View>
  );
}

export function RowIcon({ name }: { name: string }) {
  return (
    <View style={{ width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: tint() }}>
      <Icon name={name} size={21} />
    </View>
  );
}

export function Initial({ name, size = 42, selected }: { name: string; size?: number; selected?: boolean }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: selected ? themeBackground("#FFFFFF") : themeSurface("#E9DAF7"),
      }}
    >
      <Text style={{ fontFamily: "DMSans_700Bold", fontSize: size * 0.4, color: C.purple }}>
        {(name.trim()[0] || "?").toUpperCase()}
      </Text>
    </View>
  );
}

export function Tag({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "good" | "warn" | "late" }) {
  const background = { plain: "#F4ECFA", good: "#E5F5EC", warn: "#FFF1E0", late: "#FFF0F1" }[tone];
  const color = { plain: C.deep, good: themeForeground("#1B7A55"), warn: themeForeground("#8A5313"), late: C.rose }[tone];
  return (
    <View style={{ alignSelf: "flex-start", borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4, backgroundColor: themeSurface(background) }}>
      <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 12.5, color }}>{children}</Text>
    </View>
  );
}

export function Segments<T extends string>({ options, value, onChange }: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", borderRadius: 18, padding: 4, backgroundColor: tint() }}>
      <TabIndicator
        index={options.findIndex((option) => option.value === value)}
        count={options.length}
        inset={4}
        style={{ top: 4, bottom: 4, borderRadius: 14, backgroundColor: themeBackground("#FFFFFF") }}
      />
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={{
              flex: 1,
              minHeight: 44,
              borderRadius: 14,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={[S.h3, { fontSize: 14, color: selected ? C.purple : C.muted }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function ChipButton({ label, selected, disabled, onPress, left, role = "radio" }: {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
  left?: React.ReactNode;
  role?: "radio" | "checkbox";
}) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={role === "radio" ? { selected, checked: selected, disabled } : { checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 46,
        maxWidth: "100%",
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingLeft: left ? 7 : 16,
        paddingRight: 16,
        borderRadius: 23,
        borderWidth: 1,
        borderColor: selected ? themeAction(C.purple) : themeBorder("#E3D5EC"),
        backgroundColor: selected ? themeAction(C.purple) : themeBackground("#FFFFFF"),
        opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
      })}
    >
      {left}
      <Text style={[S.h3, { flexShrink: 1, paddingVertical: 8, fontSize: 14, color: selected ? onPurple() : C.ink }]}>{label}</Text>
    </Pressable>
  );
}

export function Choices<T extends string>({ options, value, onChange, disabled }: {
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {options.map((option) => (
        <ChipButton
          key={option.value}
          label={option.label}
          selected={option.value === value}
          disabled={disabled}
          onPress={() => onChange(option.value)}
        />
      ))}
    </View>
  );
}

export function PeopleChoices({ people, value, onChange, disabled, anyone }: {
  people: { id: string; name: string }[];
  value: string | null;
  onChange: (id: string | null) => void;
  disabled?: boolean;
  /** Adds a choice for leaving it open to everyone. */
  anyone?: string;
}) {
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {people.map((person) => (
        <ChipButton
          key={person.id}
          label={person.name}
          selected={value === person.id}
          disabled={disabled}
          onPress={() => onChange(person.id)}
          left={<Initial name={person.name} size={32} selected={value === person.id} />}
        />
      ))}
      {anyone && (
        <ChipButton label={anyone} selected={value === null} disabled={disabled} onPress={() => onChange(null)} />
      )}
    </View>
  );
}

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Monday is 1 and Sunday is 7, as the schedule tables store them. */
export function WeekdayChoices({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {weekdays.map((label, index) => {
        const day = index + 1;
        const selected = value.includes(day);
        return (
          <ChipButton
            key={label}
            role="checkbox"
            label={label}
            selected={selected}
            onPress={() =>
              onChange(selected ? value.filter((item) => item !== day) : [...value, day].sort((a, b) => a - b))
            }
          />
        );
      })}
    </View>
  );
}

export function FormPart({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Text style={[S.h3, { fontSize: 16 }]}>{title}</Text>
      {children}
    </View>
  );
}

export function FormTitle({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <Text accessibilityRole="header" style={[S.title, { flex: 1, fontSize: 27, lineHeight: 33 }]}>{title}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={onClose}
        style={({ pressed }) => ({
          width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center",
          backgroundColor: tint(), opacity: pressed ? 0.7 : 1,
        })}
      >
        <Icon name="close" size={23} />
      </Pressable>
    </View>
  );
}

/** Keeps the less common choices out of the way until someone wants them. */
export function MoreOptions({ children, title = "More options", open: startOpen = false }: {
  children: React.ReactNode;
  title?: string;
  open?: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  return (
    <View style={{ gap: 20 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 7 }}
      >
        <Text style={[S.h3, { fontSize: 15, color: C.purple }]}>{title}</Text>
        <Icon name={open ? "chevron-up" : "chevron-down"} size={18} />
      </Pressable>
      {open && children}
    </View>
  );
}

export function LinkButton({ title, onPress, tone, disabled, icon }: {
  title: string;
  onPress: () => void;
  tone?: "late";
  disabled?: boolean;
  icon?: string;
}) {
  const color = tone === "late" ? C.rose : C.purple;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 46,
        borderRadius: 23,
        paddingHorizontal: 16,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 7,
        borderWidth: 1,
        // Same as the fill in light mode; in dark mode it keeps the button visible on a card.
        borderColor: themeBorder(tone === "late" ? "#FFF0F1" : "#F4ECFA"),
        backgroundColor: themeSurface(tone === "late" ? "#FFF0F1" : "#F4ECFA"),
        opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
      })}
    >
      {icon && <Icon name={icon} size={18} color={color} />}
      <Text style={[S.h3, { fontSize: 14, color }]}>{title}</Text>
    </Pressable>
  );
}

function PickerButton({ label, value, icon, onPress }: { label: string; value: string; icon: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}. Change`}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 64,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: themeBorder("#E3D5EC"),
        backgroundColor: themeBackground("#FFFFFF"),
        paddingHorizontal: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 11,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon name={icon} size={22} />
      <View style={{ flex: 1 }}>
        <Text style={[S.small, { fontSize: 12.5 }]}>{label}</Text>
        <Text style={[S.h3, { fontSize: 16 }]}>{value}</Text>
      </View>
    </Pressable>
  );
}

function PickerSheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 16 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close without changing"
          onPress={onClose}
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: scrim }}
        />
        <View accessibilityViewIsModal style={[S.card, { width: "100%", maxWidth: 380, gap: 14 }]}>
          <View style={S.between}>
            <Text accessibilityRole="header" style={S.h2}>{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
              <Icon name="close" size={23} />
            </Pressable>
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );
}

function MonthButton({ name, icon, onPress }: { name: string; icon: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={onPress}
      style={{ width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: tint() }}
    >
      <Icon name={icon} size={21} />
    </Pressable>
  );
}

function CalendarSheet({ title, value, onChange, onClose }: {
  title: string;
  value: string;
  onChange: (day: string) => void;
  onClose: () => void;
}) {
  const [month, setMonth] = useState(() => parseDoctorVisitDate(value) ?? new Date());
  const today = localDay(new Date());
  return (
    <PickerSheet title={title} onClose={onClose}>
      <View style={S.between}>
        <MonthButton name="Previous month" icon="chevron-back" onPress={() => setMonth((current) => moveDoctorVisitMonth(current, -1))} />
        <Text style={S.h3}>{month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</Text>
        <MonthButton name="Next month" icon="chevron-forward" onPress={() => setMonth((current) => moveDoctorVisitMonth(current, 1))} />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {["S", "M", "T", "W", "T", "F", "S"].map((name, index) => (
          <Text key={index} style={[S.small, { width: "14.28%", textAlign: "center", paddingBottom: 6, fontSize: 13 }]}>{name}</Text>
        ))}
        {doctorVisitCalendarDays(month).map((day, index) => {
          if (day === null) return <View key={index} style={{ width: "14.28%", height: 46 }} />;
          const cell = formatDoctorVisitDate(month.getFullYear(), month.getMonth(), day);
          const selected = cell === value;
          return (
            <Pressable
              key={index}
              accessibilityRole="button"
              accessibilityLabel={parseDoctorVisitDate(cell)?.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              accessibilityState={{ selected }}
              onPress={() => { onChange(cell); onClose(); }}
              style={{ width: "14.28%", height: 46, alignItems: "center", justifyContent: "center" }}
            >
              <View
                style={{
                  width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center",
                  backgroundColor: selected ? themeAction(C.purple) : "transparent",
                  borderWidth: cell === today && !selected ? 1.5 : 0,
                  borderColor: C.purple,
                }}
              >
                <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 16, color: selected ? onPurple() : C.ink }}>{day}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </PickerSheet>
  );
}

const dial = 268;
const dot = 46;

function ClockSheet({ title, value, onChange, onClose }: {
  title: string;
  value: string;
  onChange: (time: string) => void;
  onClose: () => void;
}) {
  const [parts, setParts] = useState(() => timeParts(value));
  const [step, setStep] = useState<"hour" | "minute">("hour");
  const numbers = Array.from({ length: 12 }, (_, index) =>
    step === "hour" ? index || 12 : index * 5,
  );
  const current = step === "hour" ? parts.hour : parts.minute;
  const radius = dial / 2 - dot / 2 - 6;

  function choose(number: number) {
    if (step === "hour") {
      setParts((old) => ({ ...old, hour: number }));
      setStep("minute");
    } else {
      setParts((old) => ({ ...old, minute: number }));
    }
  }

  function readout(kind: "hour" | "minute", text: string) {
    const selected = step === kind;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={kind === "hour" ? `Hour ${text}. Change` : `Minutes ${text}. Change`}
        accessibilityState={{ selected }}
        onPress={() => setStep(kind)}
        style={{ minWidth: 68, minHeight: 60, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: selected ? tint() : "transparent" }}
      >
        <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 36, color: selected ? C.purple : C.ink }}>{text}</Text>
      </Pressable>
    );
  }

  return (
    <PickerSheet title={title} onClose={onClose}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 }}>
        {readout("hour", String(parts.hour))}
        <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 32, color: C.ink }}>:</Text>
        {readout("minute", String(parts.minute).padStart(2, "0"))}
        <View style={{ marginLeft: 10, gap: 5 }}>
          {[false, true].map((afternoon) => {
            const selected = parts.afternoon === afternoon;
            return (
              <Pressable
                key={String(afternoon)}
                accessibilityRole="radio"
                accessibilityState={{ selected, checked: selected }}
                onPress={() => setParts((old) => ({ ...old, afternoon }))}
                style={{ width: 60, minHeight: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: selected ? themeAction(C.purple) : tint() }}
              >
                <Text style={[S.h3, { color: selected ? onPurple() : C.purple }]}>{afternoon ? "PM" : "AM"}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <Text style={[S.body, { textAlign: "center" }]}>{step === "hour" ? "Tap the hour" : "Tap the minutes"}</Text>
      <View style={{ width: dial, height: dial, borderRadius: dial / 2, alignSelf: "center", backgroundColor: tint() }}>
        {numbers.map((number, index) => {
          const angle = (index / 12) * Math.PI * 2 - Math.PI / 2;
          const selected = number === current;
          return (
            <Pressable
              key={number}
              accessibilityRole="button"
              accessibilityLabel={step === "hour" ? `${number} o’clock` : `${number} minutes`}
              accessibilityState={{ selected }}
              onPress={() => choose(number)}
              style={{
                position: "absolute",
                left: dial / 2 + Math.cos(angle) * radius - dot / 2,
                top: dial / 2 + Math.sin(angle) * radius - dot / 2,
                width: dot, height: dot, borderRadius: dot / 2,
                alignItems: "center", justifyContent: "center",
                backgroundColor: selected ? themeAction(C.purple) : "transparent",
              }}
            >
              <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 17, color: selected ? onPurple() : C.ink }}>
                {step === "hour" ? number : String(number).padStart(2, "0")}
              </Text>
            </Pressable>
          );
        })}
        <View pointerEvents="none" style={{ position: "absolute", left: dial / 2 - 5, top: dial / 2 - 5, width: 10, height: 10, borderRadius: 5, backgroundColor: themeAction(C.purple) }} />
      </View>
      <Button
        title={`Use ${doctorVisitTimeLabel(timeFromParts(parts.hour, parts.minute, parts.afternoon))}`}
        onPress={() => { onChange(timeFromParts(parts.hour, parts.minute, parts.afternoon)); onClose(); }}
      />
    </PickerSheet>
  );
}

export function DayField({ label = "Day", value, onChange, emptyLabel }: {
  label?: string;
  value: string;
  onChange: (day: string) => void;
  emptyLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <PickerButton label={label} value={!value && emptyLabel ? emptyLabel : friendlyDay(value)} icon="calendar-outline" onPress={() => setOpen(true)} />
      {open && <CalendarSheet title={label} value={value} onChange={onChange} onClose={() => setOpen(false)} />}
    </>
  );
}

export function TimeField({ label = "Time", value, onChange }: {
  label?: string;
  value: string;
  onChange: (time: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <PickerButton label={label} value={doctorVisitTimeLabel(value)} icon="time-outline" onPress={() => setOpen(true)} />
      {open && <ClockSheet title={label} value={value} onChange={onChange} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Today and Tomorrow in one tap, and a calendar for any other day. */
export function DayChoices({ value, onChange }: { value: string; onChange: (day: string) => void }) {
  const [open, setOpen] = useState(false);
  const today = localDay(new Date());
  const tomorrow = addDays(today, 1);
  const other = value !== today && value !== tomorrow;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      <ChipButton label="Today" selected={value === today} onPress={() => onChange(today)} />
      <ChipButton label="Tomorrow" selected={value === tomorrow} onPress={() => onChange(tomorrow)} />
      <ChipButton
        role="checkbox"
        label={other ? friendlyDay(value) : "Another day"}
        selected={other}
        onPress={() => setOpen(true)}
      />
      {open && <CalendarSheet title="Choose a day" value={value} onChange={onChange} onClose={() => setOpen(false)} />}
    </View>
  );
}

export function Side({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: "row", gap: 10 }}>{children}</View>;
}

/** One step back or forward, for days and weeks. */
export function Arrow({ label, icon, disabled, onPress }: {
  label: string;
  icon: "chevron-back" | "chevron-forward";
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 48,
        minHeight: 48,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: tint(),
        opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
      })}
    >
      <Icon name={icon} size={22} />
    </Pressable>
  );
}

export type Period = { startDate: string; startTime: string; endDate: string; endTime: string };

/**
 * A day with a start and an end time. The end moves to the next day by itself for a
 * night, and `EndDayField` covers anything longer.
 */
export function PeriodFields({ value, onChange }: { value: Period; onChange: (value: Period) => void }) {
  const set = (change: Partial<Period>) => {
    const next = { ...value, ...change };
    onChange({ ...next, endDate: endDayFor(next.startDate, next.startTime, next.endTime) });
  };
  return (
    <FormPart title="When?">
      <DayChoices value={value.startDate} onChange={(startDate) => set({ startDate })} />
      <Side>
        <TimeField label="Starts" value={value.startTime} onChange={(startTime) => set({ startTime })} />
        <TimeField label="Ends" value={value.endTime} onChange={(endTime) => set({ endTime })} />
      </Side>
      {value.endDate !== value.startDate && (
        <Text style={[S.body, { color: C.ink }]}>
          Ends {inSentence(friendlyDay(value.endDate))}, {doctorVisitTimeLabel(value.endTime)}
        </Text>
      )}
    </FormPart>
  );
}

export function EndDayField({ value, onChange }: { value: Period; onChange: (value: Period) => void }) {
  return (
    <FormPart title="Lasts more than a day?">
      <DayField label="Last day" value={value.endDate} onChange={(endDate) => onChange({ ...value, endDate })} />
    </FormPart>
  );
}

/** Seven days in a row. A filled dot means the day has something planned. */
export function WeekStrip({ days, value, onChange }: {
  days: { day: string; planned: boolean }[];
  value: string | null;
  onChange: (day: string | null) => void;
}) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 4 }}>
      {days.map(({ day, planned }) => {
        const date = parseDoctorVisitDate(day);
        const selected = value === day;
        return (
          <Pressable
            key={day}
            accessibilityRole="button"
            accessibilityLabel={`${friendlyDay(day)}. ${planned ? "Someone is planned" : "No one is planned"}`}
            accessibilityState={{ selected }}
            onPress={() => onChange(selected ? null : day)}
            style={{
              flex: 1,
              minHeight: 78,
              borderRadius: 18,
              alignItems: "center",
              justifyContent: "center",
              gap: 3,
              backgroundColor: selected ? themeAction(C.purple) : tint(),
            }}
          >
            <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 13, color: selected ? onPurple() : C.muted }}>
              {date?.toLocaleDateString(undefined, { weekday: "short" })}
            </Text>
            <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 18, color: selected ? onPurple() : C.ink }}>{date?.getDate()}</Text>
            <View
              style={{
                width: 8, height: 8, borderRadius: 4, borderWidth: 1.5,
                borderColor: selected ? onPurple() : planned ? C.purple : themeBorder("#C9B3DB"),
                backgroundColor: planned ? (selected ? onPurple() : C.purple) : "transparent",
              }}
            />
          </Pressable>
        );
      })}
    </View>
  );
}



/** "Every day", "Mon–Fri", "Weekends" or a short list. Monday is 1. */
export function daysLabel(days: number[]) {
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  const key = sorted.join("");
  if (key === "1234567") return "Every day";
  if (key === "12345") return "Mon–Fri";
  if (key === "67") return "Weekends";
  return sorted.map((day) => weekdays[day - 1]).join(", ");
}

export function clockRange(start: string, end: string) {
  return `${doctorVisitTimeLabel(start.slice(0, 5))} to ${doctorVisitTimeLabel(end.slice(0, 5))}${end < start ? " next day" : ""}`;
}

export type WeeklyTime = {
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  effectiveFrom: string;
  effectiveUntil: string;
};

export function WeeklyFields({ value, onChange }: { value: WeeklyTime; onChange: (value: WeeklyTime) => void }) {
  const set = (change: Partial<WeeklyTime>) => onChange({ ...value, ...change });
  return (
    <>
      <FormPart title="Which days?">
        <WeekdayChoices value={value.daysOfWeek} onChange={(daysOfWeek) => set({ daysOfWeek })} />
      </FormPart>
      <FormPart title="What time?">
        <Side>
          <TimeField label="From" value={value.startTime} onChange={(startTime) => set({ startTime })} />
          <TimeField label="Until" value={value.endTime} onChange={(endTime) => set({ endTime })} />
        </Side>
        {value.endTime < value.startTime && <Text style={S.body}>This ends the next day.</Text>}
      </FormPart>
    </>
  );
}

/** When a weekly time begins and, if it does, ends. Belongs under MoreOptions. */
export function FirstAndLastDay({ value, onChange }: { value: WeeklyTime; onChange: (value: WeeklyTime) => void }) {
  return (
    <FormPart title="From which day, and until when?">
      <Side>
        <DayField label="First day" value={value.effectiveFrom} onChange={(effectiveFrom) => onChange({ ...value, effectiveFrom })} />
        <DayField label="Last day" emptyLabel="No end" value={value.effectiveUntil} onChange={(effectiveUntil) => onChange({ ...value, effectiveUntil })} />
      </Side>
      {Boolean(value.effectiveUntil) && (
        <LinkButton title="Remove the last day" onPress={() => onChange({ ...value, effectiveUntil: "" })} />
      )}
    </FormPart>
  );
}

/** What to show when a list is empty: what it means, then what to do. */
export function Empty({ title, detail }: { title: string; detail?: string }) {
  return (
    <View style={[S.card, { gap: 6 }]}>
      <Text style={S.h3}>{title}</Text>
      {Boolean(detail) && <Text style={S.body}>{detail}</Text>}
    </View>
  );
}

export function Loading({ children }: { children: React.ReactNode }) {
  return (
    <View style={[S.card, { flexDirection: "row", alignItems: "center", gap: 12 }]}>
      <ActivityIndicator color={C.purple} />
      <Text style={S.body}>{children}</Text>
    </View>
  );
}

export function Actions({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{children}</View>;
}

/** Two equal buttons side by side, such as Yes and No. */
export function YesNo({ yes, no, onYes, onNo, disabled, yesDisabled }: {
  yes: string;
  no: string;
  onYes: () => void;
  onNo: () => void;
  disabled?: boolean;
  yesDisabled?: boolean;
}) {
  return (
    <View style={{ flexDirection: "row", gap: 9 }}>
      <View style={{ flex: 1 }}><Button title={yes} disabled={disabled || yesDisabled} onPress={onYes} /></View>
      <View style={{ flex: 1 }}><Button title={no} secondary disabled={disabled} onPress={onNo} /></View>
    </View>
  );
}

/** The round tick in front of something that can be marked done. */
export function Tick({ label, selected, disabled, onPress }: {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={{ width: 44, height: 48, alignItems: "center", justifyContent: "center" }}
    >
      <View
        style={{
          width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: "center", justifyContent: "center",
          borderColor: selected ? C.purple : themeBorder("#C9B3DB"),
        }}
      >
        <Icon name="checkmark" size={18} color={selected ? C.purple : themeForeground("#C9B3DB")} />
      </View>
    </Pressable>
  );
}
