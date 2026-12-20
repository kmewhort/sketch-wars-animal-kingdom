Feature: A continuous battlefield
  Background:
    Given two players at the drawing table
    And a Battle has started

  Scenario: A launch clears only the sending pad
    When Coral draws the bee
    And Teal sends a frog on Top
    Then Teal has an empty pad
    And Teal has 1 fighters
    And Coral still has ink
    And Teal has 3 lives

  Scenario: Reinforcements meet in the middle and the survivor breaches
    When Teal sends a frog on Mid
    And Coral sends a bee on Mid
    And 21 game seconds elapse
    Then Coral has 2 lives
    And Teal has 3 lives
    And Teal has 0 fighters

  Scenario: Both players fill their three slots
    When both armies deploy in all lanes
    Then Teal has 3 fighters
    And Coral has 3 fighters
    When Teal draws the frog
    Then Teal sees "Frog"
    And Teal cannot deploy
    And Teal still has ink
    When 25 game seconds elapse
    Then Teal can deploy

  Scenario: Pausing preserves an approaching animal
    When Teal sends a bee on Low
    And I pause the game
    And 16 game seconds elapse
    Then Coral has 3 lives
    When I resume
    And 12 game seconds elapse
    Then Coral has 2 lives

  Scenario: Restart removes active fighters and unfinished strokes
    When Teal sends a bee on Top
    And Coral draws the frog
    And I restart
    Then Teal has 0 fighters
    And Coral has an empty pad
    And Coral has 3 lives

  Scenario: Three breaches produce a downloadable replay and a clean rematch
    When Teal wins an uncontested Battle
    Then the result is "Teal wins!"
    And the replay contains three accepted deployments
    When I choose Rematch
    Then Coral has 3 lives
    And Teal has 0 fighters
    And Teal has an empty pad

  Scenario: Player discoveries persist on the correct side
    When Coral sends a frog on Mid
    And I reload and open the guide
    Then only Coral has discovered the frog

  Scenario: Keyboard deployment uses the same validation rules
    When I press Q
    Then Teal has 0 fighters
    When Teal draws the frog
    Then Teal can deploy
    When I press Q
    Then Teal has 1 fighters

  Scenario: A finished match can be scrubbed back to the first deployment
    When Teal wins an uncontested Battle
    And I watch the replay and seek to the end
    Then the last replay animal is a bee
    When I rewind the replay
    Then I see the opening scoreboard

  Scenario: One side cannot gain slots by double submitting
    When Teal draws the bee
    Then Teal can deploy
    When I press Q
    And I press Q
    Then Teal has 1 fighters

  Scenario: Frozen results ignore keyboard shortcuts
    When Teal wins an uncontested Battle
    And I press P
    Then the result is "Teal wins!"
