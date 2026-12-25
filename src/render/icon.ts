import { type SVGTemplateResult, nothing, svg } from "lit-html"
import type { CardIcon, IconArt } from "../domain/Icon.ts"
import { type RenderContext, uniqueId } from "./RenderedCard.ts"

const DISC = "#414042"

/** The picture of an own icon, in a 512 box */
export const artImage = ({ data, fit }: IconArt): SVGTemplateResult => {
  const image = svg`<image href=${data} width="512" height="512"/>`
  if (!fit) return image
  const [x, y, scale] = fit
  return svg`<g transform="translate(256 256) scale(${scale}) translate(${-x} ${-y})">${image}</g>`
}

/** Moves a 512 box to the place that the user selected in a disc. */
export const placement = (icon: CardIcon, radius: number, centreX = 0, centreY = 0): string => {
  const scale = iconScale(icon, radius)
  const x = centreX + (icon.x * radius) / 50
  const y = centreY + (icon.y * radius) / 50
  return `translate(${x} ${y}) rotate(${icon.rot}) scale(${icon.flip ? -scale : scale} ${scale}) translate(-256 -256)`
}

export const iconScale = (icon: CardIcon, radius: number): number => ((radius * 2) / 512) * (icon.scale / 100)

/** The white icon on a dark disc. Radii are in points. There is no white ring if the two radii are equal. */
export const discIcon = (
  icon: CardIcon,
  { shapes }: RenderContext,
  outer: number,
  inner: number,
  style: string | typeof nothing = nothing,
) => {
  const id = uniqueId()
  const path = shapes.get(icon.ref)
  const shape = icon.art ? artImage(icon.art) : path ? svg`<path fill="#fff" d=${path}/>` : nothing
  return svg`<svg class="icon" style=${style} viewBox="${-outer} ${-outer} ${outer * 2} ${outer * 2}"><clipPath id=${id}><circle r=${inner}/></clipPath>${
    outer > inner ? svg`<circle r=${outer} fill="#fff"/>` : nothing
  }<circle r=${inner} fill=${DISC}/><g clip-path="url(#${id})"><g transform=${placement(icon, inner)}>${shape}</g></g></svg>`
}

export const backIcon = (
  deck: { readonly backIcon: string; readonly backOwn: IconArt | null },
  scale: number,
): CardIcon => ({
  ref: deck.backIcon,
  scale,
  x: 0,
  y: 0,
  rot: 0,
  flip: false,
  art: deck.backOwn,
})
