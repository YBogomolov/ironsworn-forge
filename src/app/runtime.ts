import { Layer, ManagedRuntime } from "effect"
import { Typography } from "../render/Typography.ts"
import { BrowserStorage } from "../services/BrowserStorage.ts"
import { Fonts } from "../services/Fonts.ts"
import { Http } from "../services/Http.ts"
import { IconLibrary } from "../services/IconLibrary.ts"
import { OwnIcons } from "../services/OwnIcons.ts"
import { Editor } from "./Editor.ts"

const ServicesLayer = Layer.mergeAll(IconLibrary.layer, OwnIcons.layer, Fonts.layer).pipe(
  Layer.provideMerge(Layer.mergeAll(BrowserStorage.layer, Http.layer, Typography.layer)),
)

export const AppLayer = Editor.layer.pipe(Layer.provideMerge(ServicesLayer))

export type AppServices = Layer.Success<typeof AppLayer>

export const makeRuntime = () => ManagedRuntime.make(AppLayer)
