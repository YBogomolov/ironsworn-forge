/** The state of the application and all operations on it. The views call these operations and draw the state. */
import {
  Context,
  Duration,
  Effect,
  FiberHandle,
  Layer,
  Option,
  Ref,
  Result,
  type Stream,
  SubscriptionRef,
} from "effect"
import { type DeckSettings, iconRefsOf } from "../domain/Deck.ts"
import { type DeckFile, DeckFileError, parseDeckFile } from "../domain/deckFile.ts"
import { type CardIcon, type IconStyle, type OwnIcon, libraryIcon } from "../domain/Icon.ts"
import { isStarGame } from "../domain/StarDeck.ts"
import type { CardOf, ModeId } from "../modes/Mode.ts"
import { DEFAULT_MODE, MODES, isModeId, modeOfFormat } from "../modes/registry.ts"
import { Typography } from "../render/Typography.ts"
import { BrowserStorage } from "../services/BrowserStorage.ts"
import { Fonts } from "../services/Fonts.ts"
import { IconLibrary } from "../services/IconLibrary.ts"
import { OwnIcons } from "../services/OwnIcons.ts"
import * as Session from "./Session.ts"
import {
  type AppState,
  type IconDialog,
  type IconTarget,
  NO_DIALOG,
  type Notice,
  info,
  problem,
  readActive,
  updateActive,
  updateSession,
} from "./State.ts"

const MODE_KEY = "ironsworn-forge-mode"
const COMMIT_DELAY = Duration.millis(500)
const SEARCH_DELAY = Duration.millis(200)

type Transition = (state: AppState) => AppState

export interface EditorShape {
  readonly state: Effect.Effect<AppState>
  readonly changes: Stream.Stream<AppState>
  /** The current state, for the synchronous render */
  readonly current: () => AppState

  readonly switchMode: (id: ModeId) => Effect.Effect<void>
  readonly notify: (notice: Notice) => Effect.Effect<void>
  readonly showSide: (side: AppState["side"]) => Effect.Effect<void>
  /** Adds the changes to the undo history and saves the deck. */
  readonly commit: Effect.Effect<void>
  readonly undo: Effect.Effect<void>
  readonly redo: Effect.Effect<void>

  readonly selectCard: (index: number) => Effect.Effect<void>
  /** Chooses a card to print or save. It stays in the deck. */
  readonly chooseCard: (index: number, isChosen: boolean) => Effect.Effect<void>
  readonly chooseAllCards: (isChosen: boolean) => Effect.Effect<void>
  readonly addCard: (button: number) => Effect.Effect<void>
  readonly addTemplate: (template: number) => Effect.Effect<void>
  readonly duplicateCard: Effect.Effect<void>
  readonly moveCard: (steps: -1 | 1) => Effect.Effect<void>
  readonly removeCard: Effect.Effect<void>
  /** Changes the selected card while the user types. The commit follows after a short pause. */
  readonly editCard: <K extends ModeId>(id: K, update: (card: CardOf<K>) => CardOf<K>) => Effect.Effect<void>
  /** Changes the selected card in one step of the undo history. */
  readonly changeCard: <K extends ModeId>(
    id: K,
    update: (card: CardOf<K>) => CardOf<K>,
    focus?: string,
  ) => Effect.Effect<void>
  readonly editIcon: (update: Partial<CardIcon>) => Effect.Effect<void>
  readonly changeIcon: (update: Partial<CardIcon>) => Effect.Effect<void>
  readonly restyleIcon: (style: IconStyle) => Effect.Effect<void>
  readonly editSettings: (update: Partial<DeckSettings>, side?: AppState["side"]) => Effect.Effect<void>
  readonly editMoves: (id: "asset" | "starforged" | "isles", update: MoveUpdate) => Effect.Effect<void>

  /** Replaces the deck of the active mode with the sample cards. The paper size stays. */
  readonly newDeck: Effect.Effect<void>
  readonly openDeck: (json: string) => Effect.Effect<void, DeckFileError>
  readonly appendDeck: (json: string) => Effect.Effect<void, DeckFileError>
  /** Loads the icons of the deck. Gives the references that did not load. */
  readonly loadIcons: Effect.Effect<ReadonlyArray<string>>

  readonly loadFonts: Effect.Effect<void>
  readonly addFontFiles: (files: ReadonlyArray<File>) => Effect.Effect<void>

  readonly closeDialog: Effect.Effect<void>
  readonly openTemplates: Effect.Effect<void>
  readonly searchTemplates: (query: string) => Effect.Effect<void>
  /** Shows the preview of an official card. */
  readonly showTemplate: (template: number) => Effect.Effect<void>
  readonly openIcons: (target: IconTarget) => Effect.Effect<void>
  /** Searches after a short pause. */
  readonly typeIconQuery: (query: string) => Effect.Effect<void>
  /** Starts a new search immediately, without selected tags. */
  readonly searchIcons: (query: string) => Effect.Effect<void>
  readonly toggleIconTag: (tag: string) => Effect.Effect<void>
  readonly toggleTagList: Effect.Effect<void>
  readonly clearIconTags: Effect.Effect<void>
  readonly chooseLibraryIcon: (ref: string) => Effect.Effect<void>
  readonly chooseOwnIcon: (icon: OwnIcon) => Effect.Effect<void>
  readonly addOwnIcons: (files: ReadonlyArray<File>) => Effect.Effect<void>
  readonly removeOwnIcons: Effect.Effect<void>
}

interface MoveUpdate {
  readonly autoMoves?: boolean
  readonly moves?: string
}

/** The mode of a deck file. A file without a sign of its format belongs to the active mode. */
const modeOfFile = ({ format }: DeckFile, active: ModeId): ModeId => modeOfFormat(format) ?? active

/** The Starforged modes share the card data, so each can take the cards of the other. */
const canAppendDirectly = (file: DeckFile, active: ModeId): boolean =>
  isStarGame(file.format) && (active === "starforged" || active === "isles")

const plural = (count: number, one: string, many: string): string => (count === 1 ? one : many)

const updateIconDialog = (state: AppState, update: Partial<IconDialog>): AppState =>
  state.dialog.kind === "icons" ? { ...state, dialog: { ...state.dialog, ...update } } : state

const focusOn =
  (selector: string, select = false): Transition =>
  (before) => ({ ...before, focus: { selector, select } })

const withIcon =
  (icon: Partial<CardIcon>): Transition =>
  (before) =>
    updateActive(before, (session) =>
      Session.updateCardAt(session, session.selected, (card) => ({
        ...card,
        icon: { ...card.icon, ...icon },
      })),
    )
const withSettings =
  (settings: Partial<DeckSettings>): Transition =>
  (before) =>
    updateActive(before, (session) => Session.replaceDeck(session, { ...session.deck, ...settings }))

const openIn =
  <K extends ModeId>(id: K, content: unknown): Transition =>
  (before) =>
    updateSession(before, id, (session, mode) => ({
      ...Session.start(mode, mode.decode(content)),
      history: session.history,
    }))
/** The new deck is a step in the undo history of the current deck. */
const restartDeck: Transition = (before) =>
  updateActive(before, (session, mode) => ({
    ...Session.start(mode, { ...mode.startDeck, paper: session.deck.paper }),
    history: session.history,
  }))
const appendIn =
  <K extends ModeId>(id: K, content: unknown): Transition =>
  (before) =>
    updateSession(before, id, (session, mode) => Session.append(mode, session, mode.decode(content)))

const iconOf = (current: AppState) =>
  readActive(current, (session, mode) => Session.selectedCard(mode, session).icon)

const make = Effect.gen(function* () {
  const storage = yield* BrowserStorage
  const library = yield* IconLibrary
  const ownIcons = yield* OwnIcons
  const fonts = yield* Fonts
  const typography = yield* Typography
  const pendingCommit = yield* FiberHandle.make<void, never>()
  const pendingSearch = yield* FiberHandle.make<void, never>()
  const pendingIndex = yield* FiberHandle.make<void, never>()

  const loadSession = <K extends ModeId>(id: K): Effect.Effect<Session.Session<K>> => {
    const mode = MODES[id]
    return storage
      .readJson(mode.storageKey)
      .pipe(
        Effect.map((saved) =>
          Session.start(mode, Option.match(saved, { onNone: () => mode.startDeck, onSome: mode.decode })),
        ),
      )
  }
  const sessions = yield* Effect.all({
    asset: loadSession("asset"),
    delve: loadSession("delve"),
    starforged: loadSession("starforged"),
    isles: loadSession("isles"),
  })
  const lastMode = Option.getOrUndefined(yield* storage.readText(MODE_KEY))
  const ref = yield* SubscriptionRef.make<AppState>({
    mode: isModeId(lastMode) ? lastMode : DEFAULT_MODE,
    sessions,
    side: "front",
    notice: null,
    dialog: NO_DIALOG,
    focus: null,
    shapes: yield* library.shapes,
    iconIndex: [],
    ownIcons: yield* ownIcons.all,
    missingFonts: [],
    rejectedFontFiles: [],
    fontRevision: 0,
  })
  /** The decks as they are in the storage. A deck without changes is not written again. */
  const savedDecks = yield* Ref.make<Readonly<Record<ModeId, unknown>>>({
    asset: sessions.asset.deck,
    delve: sessions.delve.deck,
    starforged: sessions.starforged.deck,
    isles: sessions.isles.deck,
  })

  const state = SubscriptionRef.get(ref)
  const update = (transition: Transition) => SubscriptionRef.update(ref, transition)
  /** A change of the deck shows the front and removes the message. */
  const change = (transition: Transition) =>
    update((before) => transition({ ...before, side: "front", notice: null }))
  const notify = (notice: Notice) => update((before) => ({ ...before, notice }))

  const save = Effect.gen(function* () {
    const { mode, sessions: current } = yield* state
    const encodeDeck = <K extends ModeId>(id: K) => MODES[id].encode(current[id].deck)
    const { deck } = current[mode]
    if ((yield* Ref.get(savedDecks))[mode] === deck) return
    yield* storage.writeJson(MODES[mode].storageKey, encodeDeck(mode)).pipe(
      Effect.andThen(Ref.update(savedDecks, (saved) => ({ ...saved, [mode]: deck }))),
      Effect.catchTag("StorageError", (error) =>
        Effect.logWarning("The deck is not saved", error).pipe(
          Effect.andThen(notify(problem("The browser storage is full. Use Save deck."))),
        ),
      ),
    )
  })
  const commit = FiberHandle.clear(pendingCommit).pipe(
    Effect.andThen(update((before) => updateActive(before, Session.commit))),
    Effect.andThen(save),
  )
  // The delayed fiber cannot use `commit`, because `commit` stops the delayed fiber.
  const commitSoon = FiberHandle.run(
    pendingCommit,
    Effect.sleep(COMMIT_DELAY).pipe(
      Effect.andThen(update((before) => updateActive(before, Session.commit))),
      Effect.andThen(save),
    ),
  ).pipe(Effect.asVoid)

  const edit = (transition: Transition) => change(transition).pipe(Effect.andThen(commitSoon))
  /** Commits the earlier typing first, so that this change is its own undo step. */
  const step = (transition: Transition) =>
    commit.pipe(Effect.andThen(change(transition)), Effect.andThen(commit))

  const loadIcons = Effect.gen(function* () {
    const current = yield* state
    const failed = yield* library.load(readActive(current, ({ deck }) => iconRefsOf(deck)))
    const shapes = yield* library.shapes
    yield* update((before) => (before.shapes === shapes ? before : { ...before, shapes }))
    return failed
  }).pipe(Effect.withSpan("Editor.loadIcons"))

  const loadSubstitutes = Effect.gen(function* () {
    const { mode, missingFonts } = yield* state
    const arrived = yield* fonts.loadSubstitutes(
      missingFonts.filter((font) => MODES[mode].fonts.includes(font)),
    )
    if (!arrived) return
    yield* typography.reset
    yield* update((before) => ({ ...before, fontRevision: before.fontRevision + 1 }))
  })
  const loadFonts = Effect.gen(function* () {
    const missingFonts = yield* fonts.load
    yield* typography.reset
    yield* update((before) => ({ ...before, missingFonts, fontRevision: before.fontRevision + 1 }))
    yield* loadSubstitutes
  })

  const switchMode = Effect.fn("Editor.switchMode")(function* (id: ModeId) {
    if ((yield* state).mode === id) return
    yield* commit
    yield* change((before) => ({ ...before, mode: id, dialog: NO_DIALOG }))
    yield* Effect.ignore(storage.writeText(MODE_KEY, id))
    yield* Effect.all([loadIcons, loadSubstitutes], { concurrency: "unbounded", discard: true })
  })

  const addCardWith = (transition: Transition) =>
    step((before) => focusOn("#card-title", true)(transition(before))).pipe(
      Effect.andThen(loadIcons),
      Effect.asVoid,
    )

  const travel = (steps: -1 | 1) =>
    FiberHandle.clear(pendingCommit).pipe(
      Effect.andThen(change((before) => updateActive(before, (session) => Session.travel(session, steps)))),
      Effect.andThen(save),
      Effect.andThen(loadIcons),
      Effect.asVoid,
    )

  const editCard: EditorShape["editCard"] = (id, updateCard) =>
    edit((before) =>
      updateSession(before, id, (session) => Session.updateCardAt(session, session.selected, updateCard)),
    )
  const changeCard: EditorShape["changeCard"] = (id, updateCard, focus) =>
    step((before) => {
      const after = updateSession(before, id, (session) =>
        Session.updateCardAt(session, session.selected, updateCard),
      )
      return focus === undefined ? after : focusOn(focus)(after)
    })

  const parseFile = Effect.fnUntraced(function* (json: string) {
    const file = yield* Effect.fromResult(parseDeckFile(json))
    const { mode } = yield* state
    const isEmpty = file.cardCount === 0
    if (file.format === "unknown" && mode === "delve" && !isEmpty) {
      return yield* new DeckFileError({ message: "This file is not a Delve deck." })
    }
    return file
  })

  const loadIndex = Effect.gen(function* () {
    if ((yield* state).iconIndex.length > 0) return
    yield* update((before) => updateIconDialog(before, { status: "loading" }))
    const index = yield* Effect.result(library.index)
    yield* update((before) =>
      Result.match(index, {
        onFailure: () => updateIconDialog(before, { status: "failed" }),
        onSuccess: (icons) => updateIconDialog({ ...before, iconIndex: icons }, { status: "ready" }),
      }),
    )
  })
  /** More typing does not stop a download that runs. */
  const loadIndexOnce = FiberHandle.run(pendingIndex, loadIndex, { onlyIfMissing: true })

  const applySearch = update((before) =>
    before.dialog.kind === "icons"
      ? updateIconDialog(before, { applied: before.dialog.query.trim() })
      : before,
  ).pipe(Effect.andThen(loadIndexOnce))
  /** A new search for all icons with this word */
  const searchIcons = (query: string) =>
    FiberHandle.clear(pendingSearch).pipe(
      Effect.andThen(update((before) => updateIconDialog(before, { query, tags: [], showsTags: false }))),
      Effect.andThen(applySearch),
      Effect.asVoid,
    )

  const chooseIcon = (card: Partial<CardIcon>, back: Partial<DeckSettings>) =>
    Effect.gen(function* () {
      const { dialog } = yield* state
      if (dialog.kind !== "icons") return
      const isBack = dialog.target === "back"
      yield* step((before) => ({
        ...(isBack ? withSettings(back) : withIcon(card))(before),
        dialog: NO_DIALOG,
        side: isBack ? "back" : "front",
      }))
    })

  return Editor.of({
    state,
    changes: SubscriptionRef.changes(ref),
    current: () => SubscriptionRef.getUnsafe(ref),

    switchMode,
    notify,
    showSide: (side) => update((before) => ({ ...before, side, notice: null })),
    commit,
    undo: travel(-1),
    redo: travel(1),

    selectCard: (index) =>
      commit.pipe(
        Effect.andThen(change((before) => updateActive(before, (session) => Session.select(session, index)))),
        Effect.andThen(loadIcons),
        Effect.asVoid,
      ),
    chooseCard: (index, isChosen) =>
      update((before) => updateActive(before, (session) => Session.choose(session, index, isChosen))),
    chooseAllCards: (isChosen) =>
      update((before) => updateActive(before, (session) => Session.chooseAll(session, isChosen))),
    addCard: (button) =>
      addCardWith((before) =>
        updateActive(before, (session, mode) => {
          const maker = mode.newCards[button]
          return maker ? Session.insert(session, maker.make(Session.selectedCard(mode, session))) : session
        }),
      ),
    addTemplate: (index) =>
      addCardWith((before) =>
        updateActive({ ...before, dialog: NO_DIALOG }, (session, mode) => {
          const template = mode.templates[index]
          return template ? Session.insert(session, template.card) : session
        }),
      ),
    duplicateCard: addCardWith((before) =>
      updateActive(before, (session, mode) => Session.insert(session, Session.selectedCard(mode, session))),
    ),
    moveCard: (steps) =>
      step((before) => updateActive(before, (session) => Session.moveSelected(session, steps))),
    removeCard: step((before) =>
      updateActive(before, (session, mode) => Session.removeSelected(mode, session)),
    ).pipe(Effect.andThen(notify(info("Card deleted. Use Undo to get it back.")))),
    editCard,
    changeCard,
    editIcon: (icon) => edit(withIcon(icon)),
    changeIcon: (icon) => step(withIcon(icon)),
    restyleIcon: Effect.fn("Editor.restyleIcon")(function* (style: IconStyle) {
      const source = iconOf(yield* state).art?.source
      if (!source) return
      const art = yield* Effect.option(ownIcons.restyle(source.src, style))
      if (Option.isNone(art)) {
        yield* notify(problem("The style of the icon did not change."))
        return
      }
      // The user can select another card or icon while the new picture is made.
      if (iconOf(yield* state).art?.source?.src === source.src) yield* step(withIcon({ art: art.value }))
    }),
    editSettings: (settings, side = "front") =>
      edit((before) => ({ ...withSettings(settings)(before), side })),
    editMoves: (id, moves) =>
      edit((before) =>
        updateSession(before, id, (session) => Session.replaceDeck(session, { ...session.deck, ...moves })),
      ),

    newDeck: step(restartDeck).pipe(
      Effect.andThen(loadIcons),
      Effect.andThen(notify(info("New deck started. Use Undo to get the previous deck back."))),
    ),
    openDeck: Effect.fn("Editor.openDeck")(function* (json: string) {
      const file = yield* parseFile(json)
      const id = modeOfFile(file, (yield* state).mode)
      yield* switchMode(id)
      yield* step(openIn(id, file.content))
      yield* loadIcons
    }),
    appendDeck: Effect.fn("Editor.appendDeck")(function* (json: string) {
      const file = yield* parseFile(json)
      if (file.cardCount === 0) return yield* new DeckFileError({ message: "The file has no cards." })
      const active = (yield* state).mode
      const id = canAppendDirectly(file, active) ? active : modeOfFile(file, active)
      yield* switchMode(id)
      yield* step(appendIn(id, file.content))
      yield* loadIcons
      const count = file.cardCount
      yield* notify(
        info(
          `${count} ${plural(count, "card", "cards")} added to the end of the deck. Use Undo to remove ${plural(count, "it", "them")}.`,
        ),
      )
    }),
    loadIcons,

    loadFonts,
    addFontFiles: Effect.fn("Editor.addFontFiles")(function* (files: ReadonlyArray<File>) {
      const rejectedFontFiles = yield* fonts.keepFiles(files)
      yield* loadFonts
      yield* update((before) => ({ ...before, rejectedFontFiles }))
    }),

    closeDialog: update((before) =>
      before.dialog.kind === "none" ? before : { ...before, dialog: NO_DIALOG },
    ),
    openTemplates: update((before) => ({ ...before, dialog: { kind: "templates", query: "", shown: null } })),
    searchTemplates: (query) =>
      update((before) => ({ ...before, dialog: { kind: "templates", query, shown: null } })),
    showTemplate: (shown) =>
      update((before) =>
        before.dialog.kind === "templates" && before.dialog.shown !== shown
          ? { ...before, dialog: { ...before.dialog, shown } }
          : before,
      ),
    openIcons: Effect.fnUntraced(function* (target: IconTarget) {
      const icons = yield* ownIcons.all
      yield* update((before) => ({
        ...before,
        ownIcons: icons,
        dialog: {
          kind: "icons",
          target,
          query: "",
          applied: "",
          tags: [],
          showsTags: false,
          status: "ready",
          message: "",
        },
      }))
      yield* loadIndexOnce
    }),
    typeIconQuery: (query) =>
      update((before) => updateIconDialog(before, { query, showsTags: false })).pipe(
        Effect.andThen(
          FiberHandle.run(pendingSearch, Effect.sleep(SEARCH_DELAY).pipe(Effect.andThen(applySearch))),
        ),
        Effect.asVoid,
      ),
    searchIcons,
    toggleIconTag: (tag) =>
      update((before) => {
        if (before.dialog.kind !== "icons") return before
        const { tags } = before.dialog
        return updateIconDialog(before, {
          tags: tags.includes(tag) ? tags.filter((other) => other !== tag) : [...tags, tag],
        })
      }),
    toggleTagList: update((before) =>
      before.dialog.kind === "icons"
        ? updateIconDialog(before, { showsTags: !before.dialog.showsTags })
        : before,
    ),
    clearIconTags: update((before) => updateIconDialog(before, { tags: [] })),
    chooseLibraryIcon: Effect.fn("Editor.chooseLibraryIcon")(function* (iconRef: string) {
      yield* chooseIcon({ ref: iconRef, art: null }, { backIcon: iconRef, backOwn: null })
      const failed = yield* loadIcons
      if (failed.includes(iconRef)) {
        yield* notify(problem("The icon did not load. Check your connection, then choose it again."))
      }
    }),
    chooseOwnIcon: ({ art }) =>
      chooseIcon({ ref: libraryIcon().ref, art }, { backIcon: "", backOwn: { ...art, source: null } }),
    addOwnIcons: Effect.fn("Editor.addOwnIcons")(function* (files: ReadonlyArray<File>) {
      yield* update((before) => updateIconDialog(before, { message: "The import runs." }))
      const { added, problems, kept } = yield* ownIcons.add(files)
      const icons = yield* ownIcons.all
      const message = [
        `${added} ${plural(added, "icon", "icons")} added. Click an icon to use it.`,
        ...(problems.length > 0 ? [`Not added: ${problems.join("; ")}.`] : []),
        ...(kept ? [] : ["The browser storage is full, so this list lasts only until you close the page."]),
      ].join(" ")
      yield* update((before) => ({ ...before, ownIcons: icons }))
      yield* searchIcons("")
      yield* update((before) => updateIconDialog(before, { message }))
    }),
    removeOwnIcons: ownIcons.removeAll.pipe(
      Effect.andThen(
        update((before) =>
          updateIconDialog(
            { ...before, ownIcons: [] },
            {
              message:
                "Your icons are removed from this list, for all modes. Cards that use them do not change.",
            },
          ),
        ),
      ),
    ),
  })
})

export class Editor extends Context.Service<Editor, EditorShape>()("forge/app/Editor") {
  static readonly layer = Layer.effect(Editor, make)
}
