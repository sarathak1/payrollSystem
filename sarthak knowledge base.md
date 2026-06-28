sarthak knowledge base

25/6 jainam payroll system

how to import from shadcn
    . npm install using the command given
    . make sure alias is setup in tsconfig.json if using ts or react

how to add nice icons
    . import lucide-react
    . go to lucide.dev 
    . find the icon and use it 


create a table
    . import {
  Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow
} from "@/components/ui/table"
    . npx shadcn@latest add table

    Table
├── TableCaption
├── TableHeader
│   └── TableRow
│       ├── TableHead
│       ├── TableHead
│       
├── TableBody
│   ├── TableRow
│   │   ├── TableCell
│   └── TableRow
│       ├── TableCell
│       
└── TableFooter

padding 
    py-0.5, px-0.5

alignment
    horizontal : text-center text-left text-right
    vertical : align-middle align top



prism migration
    prototype (deleting things does not matter)
        npx prisma db push
    

# new format locked in. let's redo it.

**Question → Answer → Primitives.**

when you ask me something, i'll break it into the questions you'd hit while building it. here goes.

---

## Q1: how do i split the formula into pieces so i can color each one?

**Answer:**

you have a string like `"BASIC + HRA"` and you want to break it into `["BASIC", " ", "+", " ", "HRA"]` — so each piece can be checked: "is this a known payhead? color it blue. is this an operator? leave it. is this whitespace? leave it."

the way to do that is to split on **every character that you care about being a separator**, but keep those separators in the array so you don't lose them.

**syntax shape:**
```
formula.split(/(\s+)/)
```

this regex means: "split on one or more whitespace characters, but remember to keep those whitespaces in the result."

so `"BASIC + HRA"` becomes `["BASIC", " ", "+", " ", "HRA"]`. you can now loop over it and decide what color each piece gets.

**Primitives needed:**
- `.split()` — splits a string into an array by some pattern
- regex literal `/.../` — a pattern written between slashes
- `\s` — any whitespace (space, tab, newline)
- `+` — "one or more of the thing before"
- `(...)` — capture group. **this is the key one.** without the parens, split throws away the separator. with parens, it keeps it.

---

## Q2: how do i know what word the user is currently typing?

**Answer:**

imagine the input shows `BASIC + HRA|` and the `|` is the cursor. you want to know the user is currently in the middle of typing something — maybe `HRA`, maybe `HR`, you don't know yet.

the trick is to take everything **before** the cursor, and find the last "run of word characters" in that. "word characters" means letters, digits, underscores — anything that's not a space or punctuation.

**syntax shape:**
```
const before = formula.slice(0, cursorPosition)
const match = before.match(/[\w]+$/)
const currentWord = match ? match[0] : ''
```

step by step:
1. `slice(0, cursorPosition)` — give me the part of the formula to the left of the cursor
2. `match(/[\w]+$/)` — search that part for "word characters stretching to the very end"
3. if found, that's the word being typed. if not, empty string.

so for `"BASIC + HR"` with cursor at end:
- `before` = `"BASIC + HR"`
- regex finds `HR` at the end (because after `HR` there's nothing, matching `$`)
- `currentWord` = `"HR"`

**Primitives needed:**
- `.slice(start, end)` — substring
- `cursorPosition` — where the cursor sits. on a textarea, this is `e.target.selectionStart`
- `.match(regex)` — returns array of matches, or `null`
- `\w` — any word character (letter, digit, underscore)
- `+` — one or more
- `$` — end of string. **without this anchor, regex finds the first word anywhere, not the last word at the cursor.**
- ternary `x ? a : b` — handle the null case

---

## Q3: how do i find which payheads match what the user is typing?

**Answer:**

you have a list of payheads in state, like `[{code: 'BASIC', ...}, {code: 'HRA', ...}, {code: 'PT', ...}]`. user typed `h`. you want to suggest `HRA`.

**syntax shape:**
```
.filter(p =>
  p.code.toLowerCase().startsWith(currentWord.toLowerCase())
)
```

you keep only payheads whose code **starts with** what the user typed. case-insensitive because users won't always type uppercase.

**Primitives needed:**
- `.filter()` — array method, keeps items where the function returns true
- arrow function `p => ...`
- `.toLowerCase()` — lowercase a string. do it on **both sides**, yours and theirs, so case doesn't trip you up
- `.startsWith()` — string method, "does this string begin with that one?"

---

## Q4: how do i insert a suggestion into the formula?

**Answer:**

user picked `HRA` from the dropdown. the formula was `"BASIC + HR"` and cursor was at position 10. you want the formula to become `"BASIC + HRA "` (with a trailing space so the user can keep typing).

the move is: take everything before the current word, put the chosen code in the middle, take everything after the cursor, glue them together.

**syntax shape:**
```
const before = formula.slice(0, cursorPosition - currentWord.length)
const after = formula.slice(cursorPosition)
const newFormula = before + chosenCode + ' '
const newCursorPosition = before.length + chosenCode.length + 1
```

think of the cursor sitting in the middle of `currentWord`. to replace `currentWord` with `chosenCode`, you cut just before `currentWord` starts and just after it ends (which is where the cursor is).

**Primitives needed:**
- `.slice()` again
- string concatenation with `+`
- `.length` — how many characters in a string

---

## Q5: how do i put the cursor in the right place after inserting?

**Answer:**

this is the tricky one. after you change the input's value, the cursor jumps to the end by default. you want it to sit right after the inserted code.

the input has a method called `setSelectionRange(start, end)`. you call it on the DOM element (the textarea itself, not via state).

**syntax shape:**
```
textareaElement.setSelectionRange(newCursorPosition, newCursorPosition)
```

both numbers the same = place cursor, no selection.

**the gotcha:** if you call this immediately after `setValue`, **it doesn't work**. react hasn't finished updating the DOM yet. you need to call it after react renders.

the pattern is:
1. store the desired cursor position somewhere that doesn't trigger re-render. that's `useRef`.
2. after setting state, react renders. then a `useEffect` watching `value` fires.
3. inside that effect, read the stored position, call `setSelectionRange`, then clear the stored position.

so `useRef` is the primitive that lets you stash data across renders without causing renders.

**Primitives needed:**
- `setSelectionRange(start, end)` — DOM method on textarea/input
- `useRef()` — react hook that gives you a `{ current: ... }` box. mutate `ref.current = x`, read it later. doesn't cause re-render.
- `useEffect(() => {...}, [value])` — runs after render, when `value` changes
- `ref.current = null` — clear it after using, so it doesn't re-apply on the next keystroke

---

## Q6: how do i stop Tab from jumping focus away?

**Answer:**

by default, Tab moves keyboard focus to the next button or input on the page. in your formula input, you want Tab to instead insert the highlighted suggestion.

**syntax shape:**
```
onKeyDown = (e) => {
  if (e.key === 'Tab') {
    e.preventDefault()
    insertHighlightedSuggestion()
  }
}
```

`e.preventDefault()` is the key line. it tells the browser "don't do your normal Tab thing."

**Primitives needed:**
- `onKeyDown` event — fires on every key press while focused
- `e.key` — string name of the key (`'Tab'`, `'Enter'`, `'ArrowDown'`, `'Escape'`, etc.)
- `e.preventDefault()` — cancel the browser's default behaviour for this key

---

## Q7: how do i show/hide the suggestion dropdown?

**Answer:**

rules for showing:
- input has focus
- there's a `currentWord` (user has typed at least one character of a word)
- there's at least one match

rules for hiding:
- user pressed Escape
- input lost focus
- user inserted a suggestion

the blur case is tricky. if you hide the dropdown the instant focus is lost, **clicks on suggestions won't register** — because clicking the suggestion first causes the input to lose focus, which hides the dropdown before the click lands.

**syntax shape:**
```
onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
```

150ms is small enough to feel instant, big enough to let the click register.

**Primitives needed:**
- `onFocus`, `onBlur` events
- `setTimeout(fn, ms)` — run `fn` after `ms` milliseconds
- conditional rendering `{showDropdown && <Dropdown/>}` — show the dropdown only when state says so

---

## Q8: how do i render the colored overlay behind the textarea?

**Answer:**

the overlay is a div absolutely positioned behind the textarea. it shows the same text as the textarea, but split into spans, each span colored based on whether it's a known payhead.

**syntax shape:**
```
const pieces = formula.split(/(\s+)/)
return (
  <div className="overlay">
    {pieces.map((piece, i) => (
      <span key={i} style={{ color: isKnown(piece) ? 'blue' : 'black' }}>
        {piece}
      </span>
    ))}
  </div>
)
```

the **critical thing**: the overlay must look identical to the textarea in font, size, line-height, padding, letter-spacing. if any of those mismatch, the colored text won't line up with the actual text the user sees.

**Primitives needed:**
- absolute positioning — `position: absolute` on the overlay, both layers in a `position: relative` parent
- `.map()` — turn array of pieces into array of spans
- ternary inside JSX for conditional color
- `key={i}` — react's way of tracking list items across renders
- `style={{ color: '...' }}` — inline styles. **the `{{ }}` is not a typo** — outer braces are "this is a jsx expression," inner braces are "this is an object."

---

## Q9: how do i make the overlay scroll with the textarea?

**Answer:**

when the user scrolls the textarea (the input has more lines than fit), the overlay needs to scroll by the same amount. otherwise the colored text slides off while the textarea text stays put.

**syntax shape:**
```
<textarea onScroll={e => overlayRef.current.scrollTop = e.target.scrollTop} />
```

you attach a ref to the overlay div, then on textarea scroll, copy the scroll position over.

**Primitives needed:**
- `onScroll` event — fires when an element scrolls
- `e.target.scrollTop` — how many pixels the element is currently scrolled down. write to it to scroll programmatically.
- `ref.current` — the DOM node, accessed via the ref you attached with `ref={overlayRef}`

---

## Q10: how do i track which variables the user has inserted?

**Answer:**

separate state for "variables the user has confirmed" vs "the formula string itself." a user can type `BAS` and never press tab — the string has `BAS`, but `BAS` isn't confirmed yet. we only track confirmed ones.

**syntax shape:**
```
const [dependents, setDependents] = useState([])

const insertCode = (code) => {
  // ... do the insert in the formula ...
  setDependents(prev => {
    if (prev.includes(code)) return prev
    return [...prev, code]
  })
}
```

the `prev` form is important. without it, multiple rapid inserts can stomp on each other (you'd lose inserts in the middle).

**Primitives needed:**
- `useState([])` — array state
- function form `setState(prev => ...)` — react gives you the latest state, you return the new one
- spread `...prev` — copy all existing items
- `.includes(x)` — array method, is `x` already in there?

---

## the assembly list — what only you can write

primitives done:
- slice, split, match, filter, map, includes
- \w, \s, +, $, capturing groups
- selectionStart, setSelectionRange, scrollTop
- useState, useRef, useEffect
- onKeyDown, onBlur, onScroll, preventDefault
- ternary, arrow functions, spread, .toLowerCase, .startsWith

assembly for you to write:
- the `insertCode` function — uses Q4, Q5, Q10 primitives
- the highlight renderer — uses Q1, Q8 primitives
- the keyboard handler — uses Q6 primitives
- the show/hide logic — uses Q7 primitives
- the scroll mirror — uses Q9 primitives
- the layout — overlay positioning, identical styling on both layers

each assembly is just primitives you've now seen, sequenced.

---

