import { createElement, Fragment } from "react";
import { Button } from "react-native";
import { act, fireEvent, render } from "@testing-library/react-native";
import { PartDefinitionEditorModal } from "../editorModals/PartDefinitionEditorModal";
import { usePartDefinitionEditor } from "../editorModals/usePartDefinitionEditor";
import { mecoSnapshot } from "../../data/__tests__/fixtures/mockData";

const material = { id: "steel", name: "Steel", category: "metal" as const, unit: "sheet",
  onHandQuantity: 3, reorderPoint: 1, location: "Rack", preferredVendorId: null, notes: "" };

function Editor({ mutate }: { mutate: (path: string, init: RequestInit) => Promise<boolean> }) {
  const editor = usePartDefinitionEditor({ partDefinitions: mecoSnapshot.partDefinitions, canCreateParts: true, mutate });
  return createElement(Fragment, null,
    createElement(Button, { title: "Open part", onPress: editor.open }),
    createElement(PartDefinitionEditorModal, { editor, materials: [material], appResponsiveStyles: { calloutBody: {}, calloutBox: {}, calloutTitle: {} } }),
  );
}

test("saving an uncertain creation does not submit a duplicate request", async () => {
  const mutate = jest.fn(async (_path: string, _init: RequestInit) => false);
  const view = render(createElement(Editor, { mutate }));
  fireEvent.press(view.getByRole("button", { name: "Open part" }));
  fireEvent.changeText(view.getByLabelText("Name"), "Bracket");
  expect(view.getByLabelText("Part number").props.value).toBe("");
  expect(view.queryByText("No material")).toBeNull();
  fireEvent.press(view.getByText("CAD, material and description"));
  fireEvent.press(view.getByText("No material"));
  fireEvent.press(view.getByText(material.name + " · " + material.unit));
  await act(async () => fireEvent.press(view.getByRole("button", { name: "Create part definition" })));
  expect(view.getByText(/Could not confirm the part definition was saved/)).toBeTruthy();
  await act(async () => fireEvent.press(view.getByRole("button", { name: "Create part definition" })));
  expect(mutate).toHaveBeenCalledTimes(1);
  const payload = JSON.parse(String(mutate.mock.calls[0][1].body));
  expect(payload).toMatchObject({ materialId: material.id, partNumber: "" });
  expect(payload).not.toHaveProperty("iteration");
});
