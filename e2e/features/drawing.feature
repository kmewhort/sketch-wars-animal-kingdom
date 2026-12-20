Feature: A drawing determines its own identity
  Background:
    Given two players at the drawing table
    And a Battle has started

  Scenario: A supported drawing becomes deployable without a selection control
    When Teal draws the frog
    Then Teal sees "Frog"
    And Teal can deploy
    And neither player has a species picker
    And Coral has an empty pad

  Scenario: Unknown ink is retained and cannot be launched
    Given the reader sees "apple" at 0.98
    When Teal draws the frog
    Then Teal sees the guess "Apple" at 98 percent
    And Teal sees no stat bars
    And Teal cannot deploy
    And Teal still has ink

  Scenario: A non-animal winner cannot be replaced with the second choice
    Given a tree outranks a bee
    When Coral draws the bee
    Then Coral cannot deploy
    And Coral sees the guess "Tree" at 55 percent
    And Coral sees no stat bars

  Scenario: A faint prediction requires more detail
    Given the reader sees "bee" at 0.09
    When Teal draws the bee
    Then Teal sees the guess "Bee" at 9 percent
    And Teal sees three stat bars
    And Teal cannot deploy
    When the reader sees "bee" at 0.86
    And Teal adds an eye
    Then Teal sees "Bee"
    And Teal can deploy

  Scenario: Undo invalidates a previous label
    When Coral draws the bee
    Then Coral sees "Bee"
    When the reader sees "giraffe" at 0.9
    And Coral adds an eye
    Then Coral sees "Giraffe"
    When the reader sees "bee" at 0.9
    And Coral undoes the last edit
    Then Coral sees "Bee"

  Scenario: An old reply cannot revive a cleared sketch
    Given the reader is slow
    When Teal draws the frog
    And Teal clears while recognition is pending
    Then Teal has an empty pad
    And Teal cannot deploy

  Scenario: The latest edit wins even if a result is in flight
    Given the reader is slow
    When Coral draws the frog
    And Coral edits while recognition is pending
    Then Coral sees "Bee"
    And Coral can deploy

  Scenario: A temporary service failure does not discard a drawing
    Given the reader fails once
    When Teal draws the frog
    Then Teal sees a retry indicator
    And Teal cannot deploy
    And Teal sees "Frog"
    And Teal can deploy

  Scenario: The public guide can explain a counter but cannot change a fighter
    When Teal draws the frog
    Then Teal sees "Frog"
    When I inspect the elephant in the field guide
    Then I see the elephant's counters
    When I close the sheet
    Then Teal sees "Frog"

  Scenario: Two fingers draw concurrently without sharing ink
    When two fingers trace different paths on opposite pads
    Then Teal still has ink
    And Coral still has ink
    When Teal taps Clear
    Then Teal has an empty pad
    And Coral still has ink

  Scenario: Dragging across the display cannot draw on the other side
    When a mouse stroke crosses both pads
    Then Teal still has ink
    And Coral has an empty pad

  Scenario: Erasing can be undone locally
    When Teal draws the bee
    Then Teal sees "Bee"
    When Teal erases across the page
    And Teal undoes the last edit
    Then Teal sees "Bee"
    And Coral has an empty pad

  Scenario Outline: Touch-friendly layouts
    Given the display is <width> by <height>
    When Teal draws the frog
    Then Teal can deploy
    And the pads do not overlap

    Examples:
      | width | height |
      | 1920  | 1080   |
      | 1024  | 768    |
      | 844   | 390    |
      | 390   | 844    |

  Scenario: Scores are frozen at launch and a fresh sketch starts from zero
    Given the reader sees "bee" at 0.3
    When Teal draws the bee
    Then Teal sees "Bee"
    When the reader sees "bee" at 0.96
    And Teal improves the drawing
    Then the health preview increases
    When I press Q
    Then Teal has 1 fighters
    And the Teal label disappears

  Scenario: An empty pen tap is never a complete animal
    When I tap Teal's canvas once
    Then Teal cannot deploy

  Scenario Outline: An animal enters at the height of the sketch between the old lanes
    When <side> draws at <height> percent of the field
    Then <side> sees the guess above the sketch
    When <side> taps Deploy
    And 1 game seconds elapse
    Then the fighter is near <height> percent of the field

    Examples:
      | side  | height |
      | Teal  | 37     |
      | Coral | 71     |

  Scenario: Clearing while erasing returns to the pen
    When Teal draws the frog
    And Teal taps Erase
    And Teal taps Clear
    And Teal draws the bee
    Then Teal sees "Bee"
    And Teal can deploy

  Scenario: A new stroke preserves the last guess while the reader works
    Given the reader sees "bee" at 0.45
    When Teal draws the bee
    Then Teal sees the guess "Bee" at 45 percent
    And Teal sees three stat bars
    Given the reader is slow
    And the reader sees "frog" at 0.66
    When Teal adds an eye
    Then Teal keeps the last guess while reading
    And Teal sees the guess "Frog" at 66 percent
    And Teal can deploy

  Scenario Outline: A battlefield drawing keeps its ground contact during deployment
    When <side> draws a bee at <position> percent across their half
    And <side> taps Deploy
    Then the launch shrinks around the same feet

    Examples:
      | side | position |
      | Teal | 71 |
      | Coral | 38 |
