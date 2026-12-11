import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import rentalService from "../api/customerRentalService";
import reservationService from "../api/customerReservationService";
import {
  canAccessStorageAgreement,
  canFetchAccessCredentials,
  canFetchStoredItems,
  parseValidAgreementId,
} from "../domain/usecases/storageEntryAccess";

// Application layer: encapsulates AccessControl (Keypad PIN, Unlock & Stored Items) page state and data wiring.

export function useAccessControl({ agreementId, loadAuxData } = {}) {
  const [showPin, setShowPin] = useState(false);
  const [alerts, setAlerts] = useState({ doorOpen: true, wrongPin: true, afterHours: true });

  // Real rentals & reservations
  const [rentals, setRentals] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [rentalsLoading, setRentalsLoading] = useState(true);
  const [localRentalId, setSelectedRentalId] = useState(null);

  const scoped = agreementId !== undefined;
  const scopedAgreementId = scoped ? parseValidAgreementId(agreementId) : null;
  const shouldLoadAuxData = loadAuxData ?? !scoped;

  // Real access credentials (PIN) for selected rental agreement
  const [credentials, setCredentials] = useState(null);
  const [credentialsLoading, setCredentialsLoading] = useState(false);
  const [credentialsFetchedId, setCredentialsFetchedId] = useState(null);
  const [credentialsError, setCredentialsError] = useState("");
  const [credentialRequest, setCredentialRequest] = useState(0);
  const [pinChanging, setPinChanging] = useState(false);
  const [pinChangeError, setPinChangeError] = useState("");

  // Stored items (items + quantities logged in unit)
  const [storedItemsData, setStoredItemsData] = useState({
    items: [],
    totalItemsCount: 0,
    totalEstimatedValue: 0,
  });
  const [itemsLoading, setItemsLoading] = useState(false);
  const [itemsError, setItemsError] = useState("");
  const itemsRequestRef = useRef(0);

  // Unlocked state per agreementId in current session & live/backend activity logs
  const [unlockedMap, setUnlockedMap] = useState({});
  const [liveLogsMap, setLiveLogsMap] = useState({});
  const [backendAccessLogs, setBackendAccessLogs] = useState([]);

  const [authorizedMembers, setAuthorizedMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [membersError, setMembersError] = useState("");

  const appendLiveLog = useCallback((unitCode, title, dot = "#2dd4a0") => {
    if (!unitCode) return;
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")} today`;
    setLiveLogsMap((prev) => {
      const list = prev[unitCode] || [];
      return {
        ...prev,
        [unitCode]: [{ icon: "lock_open", title, time: timeStr, dot, id: `${Date.now()}-${Math.random()}` }, ...list],
      };
    });
  }, []);

  useEffect(() => {
    let active = true;
    setRentalsLoading(true);
    const requests = shouldLoadAuxData
      ? [rentalService.getMyRentals(), reservationService.getMyReservations()]
      : [rentalService.getMyRentals()];

    Promise.allSettled(requests)
      .then(([rentalsRes, rsvRes]) => {
        if (!active) return;
        const list = rentalsRes?.status === "fulfilled" && Array.isArray(rentalsRes.value) ? rentalsRes.value : [];
        const rsvList = rsvRes?.status === "fulfilled" && Array.isArray(rsvRes.value) ? rsvRes.value : [];
        setRentals(list);
        setReservations(rsvList);

        if (!scoped) {
          setSelectedRentalId((curr) => {
            if (curr) return curr;
            const eligible = list.filter((r) => canAccessStorageAgreement(r));
            const first =
              eligible.find((r) => ["active", "expiring_soon", "extended", "move_out_scheduled", "confirmed", "draft", "scheduled"].includes((r.status || "").toLowerCase())) ||
              eligible[0];
            if (first?.agreementId) return first.agreementId;
            const firstRsv = rsvList.find((r) => ["confirmed", "paid", "pending"].includes(r.status?.toLowerCase())) || rsvList[0];
            return firstRsv?.id || firstRsv?.reservationId || null;
          });
        }
      })
      .catch(() => {
        // Fallback gracefully
      })
      .finally(() => {
        if (active) setRentalsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [scoped, shouldLoadAuxData]);

  const activeRentals = useMemo(() => {
    const list = rentals.filter((r) => canAccessStorageAgreement(r));
    if (list.length > 0 || scoped) return list;

    // Fallback: If customer has confirmed/paid reservations but no rental agreement returned yet
    const activeReservations = reservations.filter((r) => {
      const s = (r.status || "").toLowerCase();
      return ["confirmed", "paid", "pending", "awaiting_deposit"].includes(s);
    });

    return activeReservations.map((rsv) => ({
      agreementId: rsv.id || rsv.reservationId,
      agreementNo: rsv.reservationCode || `RSV-${rsv.id || rsv.reservationId}`,
      facilityId: rsv.facilityId,
      facilityName: rsv.facilityName || "",
      facilityAddress: rsv.facilityAddress || "",
      storageUnitId: rsv.storageUnitId || 0,
      unitCode: rsv.unitCode || "Pending",
      floorLabel: rsv.floorLabel || "",
      zoneLabel: rsv.zoneLabel || "",
      unitTypeName: rsv.unitTypeName || "Storage Unit",
      dimensions: rsv.dimensions || "",
      areaM2: rsv.areaM2,
      volumeM3: rsv.volumeM3,
      startDate: rsv.startDate,
      endDate: rsv.endDate,
      status: "draft",
      checkedInAt: null,
      isReservationFallback: true,
      reservationCode: rsv.reservationCode,
    }));
  }, [rentals, reservations, scoped]);

  const selectedRental = useMemo(() => {
    if (scoped) {
      if (!scopedAgreementId) return null;
      return activeRentals.find((r) => parseValidAgreementId(r.agreementId) === scopedAgreementId) || null;
    }
    return activeRentals.find((r) => r.agreementId === localRentalId) || activeRentals[0] || null;
  }, [activeRentals, localRentalId, scoped, scopedAgreementId]);

  const resolvedAgreementId = useMemo(() => {
    if (!selectedRental || selectedRental.isReservationFallback) return null;
    return parseValidAgreementId(selectedRental.agreementId);
  }, [selectedRental]);

  const selectedRentalId = scoped ? resolvedAgreementId : (selectedRental?.agreementId ?? localRentalId ?? null);
  const isUnitUnlocked = Boolean(resolvedAgreementId && unlockedMap[resolvedAgreementId]);
  const currentUnitCode = selectedRental?.unitCode || "";

  const matchingReservation = useMemo(() => {
    if (!selectedRental || !reservations.length) return null;
    const agrMatch = String(selectedRental.agreementNo || "").match(/-(\d+)$/);
    const rsvIdFromAgr = agrMatch ? Number(agrMatch[1]) : null;
    return (
      reservations.find((r) => rsvIdFromAgr && Number(r.id || r.reservationId) === rsvIdFromAgr) ||
      reservations.find((r) => r.unitCode && r.unitCode === selectedRental.unitCode) ||
      reservations.find((r) => Number(r.facilityId) === Number(selectedRental.facilityId)) ||
      null
    );
  }, [selectedRental, reservations]);

  // D13/D16 (#52): check-in uses the confirmation e-mail + ID card, not a QR code.
  // Only the access pass issued after handover is shown here; reservation check-in tokens are ignored.
  const checkInQrValue = useMemo(() => credentials?.gateQrToken || "", [credentials]);

  const currentFacilityCheckIn = useMemo(() => {
    if (!selectedRental?.checkedInAt) return null;
    return {
      timeLabel: new Date(selectedRental.checkedInAt).toLocaleString(),
    };
  }, [selectedRental]);

  const accessLogs = useMemo(() => {
    const liveLogs = liveLogsMap[currentUnitCode] || [];
    const apiLogs = (backendAccessLogs || []).map((ev) => ({
      id: `ev-${ev.id}`,
      icon: ev.result === "granted" ? "lock_open" : ev.result === "denied" ? "gpp_bad" : "error_outline",
      title: `${ev.accessPointName || "Door"} • ${ev.actorName || "Customer"} (${ev.result})${ev.reason ? ` — ${ev.reason}` : ""}`,
      time: ev.occurredAt ? new Date(ev.occurredAt).toLocaleString() : "",
      dot: ev.result === "granted" ? "#2dd4a0" : ev.result === "denied" ? "#ef4444" : "#f59e0b",
    }));

    const checkInLogs = currentFacilityCheckIn && apiLogs.length === 0
      ? [
          {
            icon: "qr_code_scanner",
            title: `Facility Check-in • Unit ${currentUnitCode}`,
            time: currentFacilityCheckIn.timeLabel || "Today",
            dot: "#1d5fe5",
          },
        ]
      : [];

    return [...liveLogs, ...apiLogs, ...checkInLogs];
  }, [currentUnitCode, liveLogsMap, backendAccessLogs, currentFacilityCheckIn]);

  const loadAccessLogs = useCallback(async (targetId = resolvedAgreementId) => {
    const validId = parseValidAgreementId(targetId);
    if (!validId) {
      setBackendAccessLogs([]);
      return;
    }
    try {
      const data = await rentalService.getAccessLogs(validId, { page: 1, pageSize: 20 });
      setBackendAccessLogs(Array.isArray(data?.items) ? data.items : []);
    } catch {
      setBackendAccessLogs([]);
    }
  }, [resolvedAgreementId]);

  const loadAuthorizedMembers = useCallback(async (targetId = resolvedAgreementId) => {
    const validId = parseValidAgreementId(targetId);
    if (!validId) {
      setAuthorizedMembers([]);
      return;
    }
    setMembersLoading(true);
    setMembersError("");
    try {
      const list = await rentalService.getAuthorizedMembers(validId);
      setAuthorizedMembers(Array.isArray(list) ? list : []);
    } catch (err) {
      setMembersError(err?.message || "Unable to load authorized members.");
      setAuthorizedMembers([]);
    } finally {
      setMembersLoading(false);
    }
  }, [resolvedAgreementId]);

  useEffect(() => {
    if (!shouldLoadAuxData || !resolvedAgreementId) {
      setBackendAccessLogs([]);
      setAuthorizedMembers([]);
      return;
    }
    loadAccessLogs(resolvedAgreementId);
    loadAuthorizedMembers(resolvedAgreementId);
  }, [shouldLoadAuxData, resolvedAgreementId, loadAccessLogs, loadAuthorizedMembers]);

  // Load access credentials only after selectedRental is validated and checked in
  useEffect(() => {
    let active = true;
    if (!resolvedAgreementId || !canFetchAccessCredentials(selectedRental)) {
      setCredentials(null);
      setCredentialsLoading(false);
      setCredentialsFetchedId(null);
      setCredentialsError("");
      return;
    }

    setCredentialsLoading(true);
    setCredentialsError("");
    setCredentials(null);
    setShowPin(false);

    rentalService
      .getAccessCredentials(resolvedAgreementId)
      .then((data) => {
        if (active && data) {
          setCredentials(data);
          if (credentialRequest > 0 && data.keypadPin && !data.suspendedReason && data.status !== "suspended") {
            setShowPin(true);
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        const msg = err?.message || "Unable to load access credentials for this unit.";
        setCredentialsError(msg);
      })
      .finally(() => {
        if (active) {
          setCredentialsFetchedId(resolvedAgreementId);
          setCredentialsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [resolvedAgreementId, credentialRequest, selectedRental]);

  // Load stored items only for a validated agreement AFTER unlock succeeds
  const loadStoredItems = useCallback(async (targetId = resolvedAgreementId) => {
    const validId = parseValidAgreementId(targetId);
    if (!validId) return;

    const requestSeq = ++itemsRequestRef.current;
    setItemsLoading(true);
    setItemsError("");

    try {
      const data = await rentalService.getStoredItems(validId);
      if (requestSeq !== itemsRequestRef.current) return;
      setStoredItemsData({
        items: Array.isArray(data?.items) ? data.items : [],
        totalItemsCount:
          data?.totalItemsCount ??
          (Array.isArray(data?.items) ? data.items.reduce((s, it) => s + (Number(it.quantity) || 1), 0) : 0),
        totalEstimatedValue: data?.totalEstimatedValue ?? 0,
      });
    } catch (err) {
      if (requestSeq !== itemsRequestRef.current) return;
      setItemsError(err?.message || "Unable to load stored items.");
    } finally {
      if (requestSeq === itemsRequestRef.current) {
        setItemsLoading(false);
      }
    }
  }, [resolvedAgreementId]);

  useEffect(() => {
    if (resolvedAgreementId && canFetchStoredItems(selectedRental, isUnitUnlocked)) {
      loadStoredItems(resolvedAgreementId);
    } else {
      itemsRequestRef.current += 1;
      setStoredItemsData({ items: [], totalItemsCount: 0, totalEstimatedValue: 0 });
      setItemsLoading(false);
      setItemsError("");
    }
  }, [resolvedAgreementId, selectedRental, isUnitUnlocked, loadStoredItems]);

  const handleChangePin = async (newPin, currentPin) => {
    if (!resolvedAgreementId) return;
    setPinChanging(true);
    setPinChangeError("");
    try {
      const res = await rentalService.changePin(resolvedAgreementId, { currentPin, newPin });
      setCredentials((prev) => (prev ? { ...prev, keypadPin: newPin } : prev));
      return res;
    } catch (err) {
      const msg = err?.message || "Failed to update PIN code. Please try again.";
      setPinChangeError(msg);
      throw err;
    } finally {
      setPinChanging(false);
    }
  };

  const verifyUnlockPin = async (enteredPin) => {
    const cleanPin = String(enteredPin || "").trim();
    if (!/^\d{4,8}$/.test(cleanPin)) {
      throw new Error("Please enter a valid PIN (4 to 8 digits).");
    }
    if (!resolvedAgreementId || !canFetchAccessCredentials(selectedRental)) {
      throw new Error("No active rental agreement selected.");
    }
    const res = await rentalService.unlockUnit(resolvedAgreementId, cleanPin);
    setItemsLoading(true);
    setItemsError("");
    setUnlockedMap((prev) => ({ ...prev, [resolvedAgreementId]: true }));
    appendLiveLog(currentUnitCode, `Unlocked Unit ${currentUnitCode} via PIN`, "#2dd4a0");
    if (shouldLoadAuxData) {
      loadAccessLogs(resolvedAgreementId);
    }
    return res;
  };

  const lockUnit = useCallback((targetId) => {
    const validId = parseValidAgreementId(targetId) || resolvedAgreementId;
    if (validId) {
      itemsRequestRef.current += 1;
      setStoredItemsData({ items: [], totalItemsCount: 0, totalEstimatedValue: 0 });
      setItemsLoading(false);
      setItemsError("");
      setUnlockedMap((prev) => ({ ...prev, [validId]: false }));
      appendLiveLog(currentUnitCode, `Locked Unit ${currentUnitCode}`, "#8996a9");
    }
  }, [resolvedAgreementId, currentUnitCode, appendLiveLog]);

  const handleDeclareItems = async (itemsToDeclare) => {
    if (!resolvedAgreementId || !canFetchStoredItems(selectedRental, isUnitUnlocked)) return;
    const payload = {
      items: itemsToDeclare.map((it) => ({
        itemName: String(it.itemName || "").trim(),
        quantity: Math.max(1, Number(it.quantity) || 1),
        category: it.category || "other",
        riskClassification: it.riskClassification || "standard",
        description: it.description ? String(it.description).trim() : "",
        estimatedValue: it.estimatedValue != null ? Number(it.estimatedValue) : 0,
      })),
    };
    const result = await rentalService.declareStoredItems(resolvedAgreementId, payload);
    setStoredItemsData({
      items: Array.isArray(result?.items) ? result.items : [],
      totalItemsCount: result?.totalItemsCount ?? 0,
      totalEstimatedValue: result?.totalEstimatedValue ?? 0,
    });
    const totalAdded = payload.items.reduce((sum, it) => sum + it.quantity, 0);
    appendLiveLog(currentUnitCode, `Added ${totalAdded} item(s) to Unit ${currentUnitCode}`, "#2dd4a0");
    return result;
  };

  const handleUpdateStoredItem = async (itemId, itemData) => {
    if (!resolvedAgreementId || !canFetchStoredItems(selectedRental, isUnitUnlocked)) return;
    await rentalService.updateStoredItem(resolvedAgreementId, itemId, {
      itemName: String(itemData.itemName || "").trim(),
      quantity: Math.max(1, Number(itemData.quantity) || 1),
      category: itemData.category || "other",
      riskClassification: itemData.riskClassification || "standard",
      description: itemData.description || "",
      estimatedValue: itemData.estimatedValue ?? 0,
      photoUrl: itemData.photoUrl || "",
    });
    await loadStoredItems(resolvedAgreementId);
  };

  const handleDeleteStoredItem = async (itemId) => {
    if (!resolvedAgreementId || !canFetchStoredItems(selectedRental, isUnitUnlocked)) return;
    await rentalService.deleteStoredItem(resolvedAgreementId, itemId);
    await loadStoredItems(resolvedAgreementId);
  };

  const handleAddAuthorizedMember = async (payload) => {
    if (!resolvedAgreementId) return null;
    const created = await rentalService.addAuthorizedMember(resolvedAgreementId, payload);
    await loadAuthorizedMembers(resolvedAgreementId);
    return created;
  };

  const handleRevokeAuthorizedMember = async (memberId) => {
    if (!resolvedAgreementId) return;
    await rentalService.revokeAuthorizedMember(resolvedAgreementId, memberId);
    await loadAuthorizedMembers(resolvedAgreementId);
  };

  const toggleAlert = (key) => setAlerts((prev) => ({ ...prev, [key]: !prev[key] }));

  const effectiveCredentialsLoading =
    credentialsLoading ||
    Boolean(resolvedAgreementId && canFetchAccessCredentials(selectedRental) && credentialsFetchedId !== resolvedAgreementId);

  return {
    accessLogs,
    rentals,
    rentalsLoading,
    activeRentals,
    selectedRental,
    selectedRentalId,
    setSelectedRentalId: (id) => {
      setShowPin(false);
      setCredentials(null);
      setCredentialsFetchedId(null);
      setCredentialRequest(0);
      setSelectedRentalId(id);
    },
    handleCheckIn: () => {
      if (!resolvedAgreementId || effectiveCredentialsLoading) return;
      setCredentialRequest((value) => value + 1);
    },
    currentUnitCode,
    matchingReservation,
    checkInQrValue,
    currentFacilityCheckIn,
    isUnitUnlocked,
    verifyUnlockPin,
    lockUnit,
    storedItems: storedItemsData.items,
    totalStoredItemsCount: storedItemsData.totalItemsCount,
    itemsLoading,
    itemsError,
    loadStoredItems,
    handleDeclareItems,
    handleUpdateStoredItem,
    handleDeleteStoredItem,
    showPin,
    setShowPin,
    alerts,
    toggleAlert,
    credentials,
    credentialsLoading: effectiveCredentialsLoading,
    credentialsError,
    pinChanging,
    pinChangeError,
    handleChangePin,
    authorizedMembers,
    membersLoading,
    membersError,
    loadAuthorizedMembers,
    handleAddAuthorizedMember,
    handleRevokeAuthorizedMember,
    loadAccessLogs,
  };
}
