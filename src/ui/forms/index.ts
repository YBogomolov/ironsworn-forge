import type { ModeId } from "../../modes/Mode.ts"
import type { Form } from "../View.ts"
import { assetForm } from "./asset.ts"
import { delveForm } from "./delve.ts"
import { starForm } from "./star.ts"

export const FORMS: { readonly [K in ModeId]: Form<K> } = {
  asset: assetForm,
  delve: delveForm,
  starforged: starForm("starforged"),
  isles: starForm("sundered-isles"),
}
