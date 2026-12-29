package net.hamsan.cubecoach.updates;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.Before;
import org.junit.Test;

/** The same cases as in ios/Tests/state/main.swift. */
public class UpdateStateTest {

    private final UpdateState state = new UpdateState();
    private final Set<String> there = new HashSet<>(List.of("a", "b", "c"));

    private String start() {
        return state.start("1", there::contains);
    }

    @Before
    public void installed() {
        assertEquals("", start());
        state.works();
    }

    private void run(String version) {
        assertTrue(state.offer(version));
        assertEquals(version, start());
        state.works();
    }

    @Test
    public void aNewVersionIsUsedFromTheNextStartOn() {
        state.offer("a");
        assertEquals("", state.current);
        assertEquals("a", start());
        state.works();
        assertEquals("a", start());
    }

    @Test
    public void aVersionThatNeverWorksIsLeftAfterTwoStartsAndNotTakenAgain() {
        run("a");
        state.offer("b");
        assertEquals("b", start());
        assertEquals("b", start());
        assertEquals("a", start());
        assertFalse(state.offer("b"));
        state.works();
        assertEquals("a", start());
    }

    @Test
    public void whenTheWatchRunsOutTheLastGoodOneComesAtOnce() {
        run("a");
        state.offer("b");
        start();
        state.fails();
        assertEquals("a", start());
        assertTrue(state.failed.contains("b"));
    }

    @Test
    public void withoutAGoodOneTheInstalledPagesCome() {
        state.offer("a");
        start();
        state.fails();
        assertEquals("", start());
        state.fails();
        assertEquals("", start());
        assertEquals(Set.of("a"), state.failed);
    }

    @Test
    public void aGoodVersionThatStopsWorkingIsLeftToo() {
        run("a");
        run("b");
        assertEquals("b", start());
        assertEquals("b", start());
        assertEquals("a", start());
        assertEquals("a", start());
        assertEquals("", start());
    }

    @Test
    public void theRepairIsTakenAlthoughTheBrokenOneNeverWorked() {
        run("a");
        state.offer("b");
        start();
        assertTrue(state.offer("c"));
        assertEquals("c", start());
        assertEquals("a", state.previous);
    }

    @Test
    public void aFolderThatIsGoneIsNotStartedAndNotCalledBroken() {
        run("a");
        run("b");
        there.remove("b");
        assertEquals("a", start());
        assertTrue(state.failed.isEmpty());
        there.remove("a");
        assertEquals("", start());
        state.offer("c");
        there.remove("c");
        assertEquals("", start());
    }

    @Test
    public void aNewlyInstalledAppStartsWithItsOwnPages() {
        run("a");
        state.offer("b");
        start();
        state.fails();
        assertEquals("", state.start("2", there::contains));
        assertTrue(state.failed.isEmpty());
        assertFalse(state.keeps("a"));
    }

    @Test
    public void theRunningVersionIsNotOfferedAgainAndTakesBackAnOlderOffer() {
        run("a");
        state.offer("b");
        assertFalse(state.offer("a"));
        assertEquals("a", start());
    }
}
