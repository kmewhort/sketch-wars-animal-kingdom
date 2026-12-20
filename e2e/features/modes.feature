Feature: Alternate game modes
  Background:
    Given two players at the drawing table

  Scenario: A timed duel waits for the other player before revealing
    Given a Duel has started
    When Teal sends a frog on Mid
    Then Teal has 0 fighters
    When Coral sends a bee on Mid
    And 1 game seconds elapse
    Then Teal has 1 fighters
    And Coral has 1 fighters

  Scenario: An empty round costs nobody a page
    Given a Duel has started
    When 12 game seconds elapse
    Then Teal has 3 lives
    And Coral has 3 lives

  Scenario: A player who readies twice advances the flag and scores
    Given a Duel has started
    When Teal sends a frog on Mid
    And 12 game seconds elapse
    And Teal sends a bee on Mid
    And 12 game seconds elapse
    Then Coral has 2 lives

  Scenario: A solo rival signals its move and attacks
    When I begin Expedition
    And 2 game seconds elapse
    Then the rival has started a sketch
    When I pause the game
    And 4 game seconds elapse
    Then the rival sketch is unchanged
    When I resume
    And 6 game seconds elapse
    Then the rival has drawn more ink
    And the rival announces a bee in the middle
    And Coral sees three stat bars
    When 3 game seconds elapse
    Then Coral has 1 fighters
    And Coral cannot deploy

  Scenario: Losing to the computer leaves future chapters locked
    When I begin Expedition
    And 75 game seconds elapse
    Then the result is "The wild wins!"
    When I return home
    When I open the chapter list
    Then the first 3 chapters are playable

  Scenario: The lab can compare the same pose in both directions
    When I open the art lab
    And I scrub to damage and flip the sketch
    Then the lab image changes
    And I can export valid strokes

  Scenario: A missing painter leaves Illustrated available
    Given painting is unavailable
    When I open the art lab
    And I request a generated fill
    Then the lab explains the fallback

  Scenario: Display preferences persist across reloads
    When I change to ink and reduced motion
    And I reload settings
    Then my visual choices are remembered

  Scenario Outline: Habitat cycling
    When I cycle the habitat <times> times
    And a Battle has started
    Then the clock shows "<place>"
    Examples:
      | times | place   |
      | 1     | Savanna |
      | 2     | Forest  |
      | 3     | Marsh   |
      | 4     | Pond    |

  Scenario: Winning a chapter unlocks the next encounter after reload
    When I begin Expedition
    And I rush the upper lane
    Then the result is "Chapter cleared!"
    When I reload the campaign
    Then the first 4 chapters are playable

  Scenario: Six unanswered rounds win a Duel
    Given a Duel has started
    When Coral readies alone in six rounds
    Then the result is "Coral wins!"

  Scenario: Guest art never enters the saved bestiary
    When I enable guest mode
    And a Battle has started
    And Coral sends a bee on Top
    And I reload and open the guide
    Then neither side has discovered the bee

  Scenario: The first rival line is visible immediately with reduced motion
    Given reduced motion is enabled
    When I begin Expedition
    Then the rival has started a sketch
    When 1 game seconds elapse
    Then the rival has drawn more ink

  Scenario: The computer launches from its completed drawing
    When I begin Expedition
    And I watch the final stroke
    Then the launch shrinks around the same feet


  Scenario: Clearing the third chapter first opens just one more choice
    When I open the chapter list
    Then the first 3 chapters are playable
    When I start chapter 3
    And I rush the upper lane
    Then the result is "Chapter cleared!"
    When I reload the campaign
    Then the first 4 chapters are playable
    And chapter 3 is marked cleared
    When I start chapter 3
    And I rush the upper lane
    Then the result is "Chapter cleared!"
    When I reload the campaign
    Then the first 4 chapters are playable
