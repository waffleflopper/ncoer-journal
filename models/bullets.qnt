// Two devices, one accomplishment, and one question: can a bullet be shared that the NCO never
// checked against the notes saved with it?
//
// SOURCE: effect/src/eventlog/EventRow.ts. For each top-level field the newest write wins, and
// a patch carries only the fields being written.
module bullets {
  // How a check is saved. True: the wording and the notes it was checked against are one field.
  // False: they are separate fields, and only the ones that changed are written.
  const TOGETHER: bool

  type Written = { at: int, value: int }
  type Checked = { text: int, what: int, impact: int }

  pure val DEVICES = Set("phone", "laptop")
  // WHY: Clocks can be wrong, so a write may take any time, even one in the past or one already used.
  pure val TIMES = 0.to(6)
  pure val VALUES = 0.to(2)

  var what: str -> Written
  var impact: str -> Written
  var text: str -> Written
  var forWhat: str -> Written
  var forImpact: str -> Written
  // What the open sheet shows. It stays as it was when a sync changes the entry behind it.
  var screen: str -> Checked
  var approved: Set[Checked]
  var shared: Set[Checked]

  pure def newest(a: Written, b: Written): Written = if (b.at > a.at) b else a

  pure def write(old: Written, at: int, value: int): Written =
    if (not(TOGETHER) and old.value == value) old else newest(old, { at: at, value: value })

  def shown(device: str): Checked = {
    text: text.get(device).value,
    what: what.get(device).value,
    impact: impact.get(device).value,
  }

  def ready(device: str): bool = and {
    text.get(device).value != 0,
    forWhat.get(device).value == what.get(device).value,
    forImpact.get(device).value == impact.get(device).value,
  }

  action keepNotes = all { what' = what, impact' = impact }
  action keepCheck = all { text' = text, forWhat' = forWhat, forImpact' = forImpact }
  action keepRest = all { screen' = screen, approved' = approved, shared' = shared }

  action init = {
    val blank = DEVICES.mapBy(_ => { at: 0, value: 0 })
    all {
      what' = blank,
      impact' = blank,
      text' = blank,
      forWhat' = blank,
      forImpact' = blank,
      screen' = DEVICES.mapBy(_ => { text: 0, what: 0, impact: 0 }),
      approved' = Set(),
      shared' = Set(),
    }
  }

  action edit(device: str, at: int, value: int): bool = all {
    any {
      all { what' = what.setBy(device, old => newest(old, { at: at, value: value })), impact' = impact },
      all { impact' = impact.setBy(device, old => newest(old, { at: at, value: value })), what' = what },
    },
    keepCheck,
    keepRest,
  }

  action open(device: str): bool = all {
    screen' = screen.set(device, shown(device)),
    approved' = approved,
    shared' = shared,
    keepNotes,
    keepCheck,
  }

  // The wording can come from Claude or be typed. Either way it counts only once it is checked.
  action check(device: str, at: int, wording: int): bool = {
    val seen = screen.get(device).with("text", wording)
    all {
      text' = text.setBy(device, old => write(old, at, seen.text)),
      forWhat' = forWhat.setBy(device, old => write(old, at, seen.what)),
      forImpact' = forImpact.setBy(device, old => write(old, at, seen.impact)),
      approved' = approved.union(Set(seen)),
      screen' = screen,
      shared' = shared,
      keepNotes,
    }
  }

  // Changes can arrive in any order, so each field can arrive without the others.
  action receive(sender: str, device: str): bool = all {
    any {
      all {
        what' = what.setBy(device, old => newest(old, what.get(sender))),
        impact' = impact,
        keepCheck,
      },
      all {
        impact' = impact.setBy(device, old => newest(old, impact.get(sender))),
        what' = what,
        keepCheck,
      },
      all {
        text' = text.setBy(device, old => newest(old, text.get(sender))),
        forWhat' = forWhat.setBy(device, old => newest(old, forWhat.get(sender))),
        forImpact' = forImpact.setBy(device, old => newest(old, forImpact.get(sender))),
        keepNotes,
      },
    },
    keepRest,
  }

  action share(device: str): bool = all {
    ready(device),
    shared' = shared.union(Set(shown(device))),
    screen' = screen,
    approved' = approved,
    keepNotes,
    keepCheck,
  }

  action step = {
    nondet device = oneOf(DEVICES)
    nondet sender = oneOf(DEVICES)
    nondet at = oneOf(TIMES)
    nondet value = oneOf(VALUES)
    any {
      edit(device, at, value),
      open(device),
      check(device, at, value),
      receive(sender, device),
      share(device),
    }
  }

  val onlyCheckedIsShared = shared.subseteq(approved)

  // Meant to fail: it shows that sharing is possible, so the rule above isn't true by accident.
  val nothingIsShared = shared == Set()

  // True at the start and still true after any step, so it is true of histories of any length.
  val everySavedCheckHappened = {
    val writes = tuples(TIMES, VALUES).map(((at, value)) => { at: at, value: value })
    val checks = tuples(VALUES, VALUES, VALUES)
      .map(((text_, what_, impact_)) => { text: text_, what: what_, impact: impact_ })
    and {
      what.in(DEVICES.setOfMaps(writes)),
      impact.in(DEVICES.setOfMaps(writes)),
      text.in(DEVICES.setOfMaps(writes)),
      forWhat.in(DEVICES.setOfMaps(writes)),
      forImpact.in(DEVICES.setOfMaps(writes)),
      screen.in(DEVICES.setOfMaps(checks)),
      approved.in(checks.powerset()),
      shared.in(checks.powerset()),
      onlyCheckedIsShared,
      DEVICES.forall(device => and {
        text.get(device).at == forWhat.get(device).at,
        text.get(device).at == forImpact.get(device).at,
        text.get(device).value != 0 implies approved.contains({
          text: text.get(device).value,
          what: forWhat.get(device).value,
          impact: forImpact.get(device).value,
        }),
      }),
    }
  }
}

module saved_together {
  import bullets(TOGETHER = true).*
}

module saved_apart {
  import bullets(TOGETHER = false).*
}
