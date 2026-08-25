const CONFLICT_REASON_ORDER = [
    "CAPACITY_EXCEEDED",
    "RESOURCE_IN_MAINTENANCE",
    "RESOURCE_UNAVAILABLE",
];


const idOf = (value) => {
    if (value === null || value === undefined) {
        return null;
    }

    return (value._id || value).toString();
};


const asPlainObject = (value) => typeof value?.toObject === "function"
    ? value.toObject()
    : value;


const asTime = (value) => new Date(value).getTime();


export const intervalsOverlap = (
    firstStart,
    firstEnd,
    secondStart,
    secondEnd
) => asTime(firstStart) < asTime(secondEnd) &&
    asTime(firstEnd) > asTime(secondStart);


export const deriveAllocationState = (allocation, evaluatedAt = new Date()) => {
    if (allocation.isArchived) {
        return "archived";
    }

    if (asTime(allocation.endAt) <= evaluatedAt.getTime()) {
        return "ended";
    }

    if (asTime(allocation.startAt) > evaluatedAt.getTime()) {
        return "upcoming";
    }

    return "active";
};


const availabilityReasonFor = (availabilityStatus) => {
    if (availabilityStatus === "maintenance") {
        return "RESOURCE_IN_MAINTENANCE";
    }

    if (availabilityStatus === "unavailable") {
        return "RESOURCE_UNAVAILABLE";
    }

    return null;
};


const addEvent = (events, time, kind, allocation) => {
    const event = events.get(time) || { starts: [], ends: [] };
    event[kind].push(allocation);
    events.set(time, event);
};


export const calculateResourceConflict = ({
    resource,
    allocations,
    windowStart,
    windowEnd,
    evaluatedAt = new Date(),
}) => {
    const startTime = asTime(windowStart);
    const endTime = asTime(windowEnd);

    if (!Number.isFinite(startTime) || !Number.isFinite(endTime) ||
        endTime <= startTime) {
        throw new TypeError("Conflict evaluation requires a valid time window.");
    }

    const relevantAllocations = allocations
        .map(asPlainObject)
        .filter((allocation) => !allocation.isArchived && intervalsOverlap(
            allocation.startAt,
            allocation.endAt,
            windowStart,
            windowEnd
        ));
    const events = new Map();

    events.set(startTime, { starts: [], ends: [] });
    events.set(endTime, { starts: [], ends: [] });

    for (const allocation of relevantAllocations) {
        const clippedStart = Math.max(startTime, asTime(allocation.startAt));
        const clippedEnd = Math.min(endTime, asTime(allocation.endAt));

        addEvent(events, clippedStart, "starts", allocation);
        addEvent(events, clippedEnd, "ends", allocation);
    }

    const evaluatedTime = evaluatedAt.getTime();

    if (evaluatedTime > startTime && evaluatedTime < endTime &&
        !events.has(evaluatedTime)) {
        events.set(evaluatedTime, { starts: [], ends: [] });
    }

    const eventTimes = [...events.keys()].sort((left, right) => left - right);
    const activeAllocations = new Map();
    const conflictWindows = [];
    let peakAllocatedQuantity = 0;
    let maximumExcessQuantity = 0;
    const availabilityReason = availabilityReasonFor(
        resource.availabilityStatus
    );

    for (let index = 0; index < eventTimes.length - 1; index += 1) {
        const currentTime = eventTimes[index];
        const nextTime = eventTimes[index + 1];
        const event = events.get(currentTime);

        for (const allocation of event.ends) {
            activeAllocations.delete(idOf(allocation));
        }

        for (const allocation of event.starts) {
            activeAllocations.set(idOf(allocation), allocation);
        }

        if (nextTime <= currentTime || activeAllocations.size === 0) {
            continue;
        }

        const activeRows = [...activeAllocations.values()];
        const allocatedQuantity = activeRows.reduce(
            (total, allocation) => total + Number(allocation.quantity),
            0
        );
        const excessQuantity = Math.max(
            0,
            allocatedQuantity - Number(resource.capacity)
        );
        const reasons = [];

        peakAllocatedQuantity = Math.max(
            peakAllocatedQuantity,
            allocatedQuantity
        );
        maximumExcessQuantity = Math.max(
            maximumExcessQuantity,
            excessQuantity
        );

        if (excessQuantity > 0) {
            reasons.push("CAPACITY_EXCEEDED");
        }

        if (availabilityReason && currentTime >= evaluatedTime) {
            reasons.push(availabilityReason);
        }

        if (reasons.length > 0) {
            conflictWindows.push({
                startAt: new Date(currentTime),
                endAt: new Date(nextTime),
                allocatedQuantity,
                capacity: Number(resource.capacity),
                excessQuantity,
                allocationIds: activeRows.map(idOf).sort(),
                reasons,
            });
        }
    }

    const conflictReasons = CONFLICT_REASON_ORDER.filter((reason) =>
        conflictWindows.some((window) => window.reasons.includes(reason))
    );

    return {
        hasConflict: conflictReasons.length > 0,
        conflictReasons,
        peakAllocatedQuantity,
        capacity: Number(resource.capacity),
        maximumExcessQuantity,
        conflictWindows,
    };
};


export const evaluateAllocationConflict = ({
    resource,
    allocation,
    allocations,
    evaluatedAt = new Date(),
}) => calculateResourceConflict({
    resource,
    allocations,
    windowStart: allocation.startAt,
    windowEnd: allocation.endAt,
    evaluatedAt,
});


export const allocationWithConflictState = ({
    resource,
    allocation,
    allocations,
    evaluatedAt = new Date(),
}) => {
    const allocationObject = asPlainObject(allocation);

    return {
        allocation: {
            ...allocationObject,
            allocationState: deriveAllocationState(
                allocationObject,
                evaluatedAt
            ),
        },
        conflict: evaluateAllocationConflict({
            resource,
            allocation: allocationObject,
            allocations,
            evaluatedAt,
        }),
    };
};
