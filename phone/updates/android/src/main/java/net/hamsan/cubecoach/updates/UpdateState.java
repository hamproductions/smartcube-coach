package net.hamsan.cubecoach.updates;

import java.util.LinkedHashSet;
import java.util.Set;
import java.util.function.Predicate;

/**
 * Which pages the app starts with. "" are the ones it was installed with. Knows nothing about the phone, so it is tested without one.
 * UpdateState.swift is the same for the iPhone, and both are checked with the same cases.
 */
final class UpdateState {

    static final int TRIES = 2;

    String build = "";
    String current = "";
    String previous = "";
    String next = "";
    /** Starts of `current` since it last said that it works. */
    int starts = 0;
    final Set<String> failed = new LinkedHashSet<>();

    boolean keeps(String version) {
        return version.equals(current) || version.equals(previous) || version.equals(next);
    }

    String start(String installed, Predicate<String> isThere) {
        if (!build.equals(installed)) {
            build = installed;
            current = previous = next = "";
            starts = 0;
            failed.clear();
        }
        while (!current.isEmpty() && (starts >= TRIES || !isThere.test(current))) goBack(starts >= TRIES);
        if (!next.isEmpty() && isThere.test(next)) {
            if (starts == 0) previous = current;
            current = next;
            starts = 0;
        }
        next = "";
        if (!current.isEmpty()) starts += 1;
        return current;
    }

    void works() {
        starts = 0;
    }

    /** `current` did not start. The caller asks `start` for what comes instead. */
    void fails() {
        goBack(true);
    }

    /** A version that is complete on this phone. False for one that is in use or did not start before. */
    boolean offer(String version) {
        boolean isNew = !version.equals(current) && !failed.contains(version);
        next = isNew ? version : "";
        return isNew;
    }

    private void goBack(boolean isBroken) {
        if (isBroken && !current.isEmpty()) failed.add(current);
        current = previous;
        previous = "";
        starts = 0;
    }
}
