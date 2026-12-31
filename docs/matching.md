# How a table becomes a set of swaps

The unit of exchange is a physical copy. A seat identifies one reader and the copy they brought for this round. Two people can bring the same title. Changing a title invalidates selections for the previous copy. Opening the room to another reader preserves existing picks.

## From a checklist to a plan

An edge `a → b` means that **b selected a’s copy**. Drawing direction follows the book. A directed cycle of two, three or four distinct seats can therefore be carried out with one incoming and one outgoing book for every person. Self-transfers are excluded. Readers left off the plan keep their books.

[The solver](../lib/matching.ts) enumerates cycles in the roster’s order, starting each at its lowest numbered seat. This removes rotations without confusing the two directions of a cycle. For any one subset it keeps the best ordering. Other groups can only use the seats outside that subset, so discarding a worse ordering cannot harm the rest of the plan.

The solver compares candidate plans in this order.

1. More readers matched.
2. More recipients receiving their chosen favorite.
3. More unchanged giver-to-recipient handoffs in a repair.
4. More independent groups when all earlier scores tie.

Remaining exact ties follow roster order. The rule is predictable and does not implement a fairness credit for waiting in previous events.

Let `M` be a bit mask for the readers still available. Take its lowest set bit, `v`. The best plan either leaves `v` unmatched or includes exactly one feasible cycle containing `v`. Remove that cycle and solve the smaller mask. Cache each result. The base case is the empty table. The alternatives cover all possible plans because a physical copy can travel only once.

The number of subsets is bounded by `2^n`. At twelve readers that is 4,096 states, and many need never be visited. The loop length cap keeps enumeration to at most fourth order in the number of readers. An exchange requiring an uninterrupted five-person loop can be missed by design. A swap requiring that many coordinated handoffs is outside the scope of the app.

## A departure

Once the host has a plan, groups are independent. Before a handoff starts, withdrawing one reader retires that group’s offer. The solver sees its remaining members plus unmatched readers, and the previous handoffs as tie breakers. Every replacement has a different ID and empty confirmations. Unaffected groups keep their original IDs and receipts. This deliberately favors existing commitments over recomputing a global optimum.

The boundary is **Start the handoff**. Someone might pass a book before tapping the receipt button. Once started, the group can pause for an in-person check, resume or close with its current receipts. It cannot rematch any copy.

## A check anyone can reproduce

Open `/?examples=1` or choose **Explore 256 examples** in the ShelfKnot menu. Four readers can each pick exactly one of the other three books or none. There are 4 × 4 × 4 × 4 = 256 distinct tables.

| Outcome | Tables | Derivation |
| --- | ---: | --- |
| At least one pair | 93 | Six pairs times 16 remaining choices, minus the three double-counted two-pair partitions |
| Only a three-way exchange | 32 | Four trios, two orientations, four choices for the remaining reader |
| Only a four-way exchange | 6 | Fix one starting reader and order the other three in 3! ways |
| No exchange | 125 | The remaining tables |

The [catalogue](../lib/examples.ts) computes the groups using the actual solver. The primary story allows multiple choices and is outside this restricted experiment. There is no assumption that real book clubs sample those tables uniformly.

For the broader model, [an independent test](../tests/matching.test.ts) enumerates all recipient permutations, including people keeping their books. It compares both matched counts and first-choice totals for every four-reader checklist with the first selected copy in roster order as favorite. That is 2^12 = 4,096 possible sets of directed edges. [Departure tests](../tests/repair.test.ts) then try removing each of the four people after collecting one confirmation per proposed group.

Multi-party book exchanges have [prior research, including EasyEx](https://faculty.cs.byu.edu/~ng/papers/EasyEx_poster.pdf). ShelfKnot’s design centers on explaining the handoffs, limiting the disruption when someone leaves, and keeping a physical exchange distinct from an agreement.
