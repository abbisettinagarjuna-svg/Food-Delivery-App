// ─────────────────────────────────────────────────────────────────────────────
// components/AddressSearch.jsx
// Nominatim address autocomplete + "Use my location" reverse geocode
//
// Props:
//   value      {string}    Controlled text value for the street input
//   onChange   {fn}        Called with raw string on every keystroke
//   onSelect   {fn}        Called with { street, city, state, zip, lat, lng }
//                          when the user taps a result or uses location
//   placeholder{string}    Optional placeholder text
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Alert,
} from 'react-native';
import * as Location from 'expo-location';
import { MapPin, Navigation, X } from 'lucide-react-native';
import { Colors, Spacing, FontSizes, Radius, Shadow } from '../constants/theme';

// Nominatim requires a meaningful User-Agent identifying the app + contact
const NOMINATIM_HEADERS = {
  'User-Agent': 'QuickBite-App/1.0 (support@quickbite.com)',
  'Accept-Language': 'en',
};

const DEBOUNCE_MS   = 600;
const MIN_QUERY_LEN = 3;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Parse a Nominatim result object into the shape expected by onSelect.
 * Works for both /search and /reverse responses.
 */
function parseNominatim(item) {
  const addr = item.address ?? {};

  const city =
    addr.city       ??
    addr.town        ??
    addr.village     ??
    addr.municipality ??
    addr.county      ??
    '';

  return {
    street: item.display_name ?? '',
    city,
    state:  addr.state        ?? '',
    zip:    addr.postcode     ?? '',
    lat:    parseFloat(item.lat ?? item.latitude  ?? 0),
    lng:    parseFloat(item.lon ?? item.longitude ?? 0),
  };
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function AddressSearch({
  value       = '',
  onChange,
  onSelect,
  placeholder = 'Search street, area or landmark…',
}) {
  const [results,    setResults]    = useState([]);
  const [searching,  setSearching]  = useState(false);
  const [locating,   setLocating]   = useState(false);
  const [showList,   setShowList]   = useState(false);

  const debounceRef = useRef(null);
  const abortRef    = useRef(null);

  // ── Nominatim forward search ────────────────────────────────────────────────
  const search = useCallback(async (query) => {
    if (query.length < MIN_QUERY_LEN) {
      setResults([]);
      setShowList(false);
      return;
    }

    // Cancel any in-flight request
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setSearching(true);
    try {
      const url =
        `https://nominatim.openstreetmap.org/search` +
        `?q=${encodeURIComponent(query)}&format=json&limit=5&countrycodes=in&addressdetails=1`;

      const res = await fetch(url, {
        headers: NOMINATIM_HEADERS,
        signal: controller.signal,
      });

      if (!res.ok) throw new Error(`Nominatim ${res.status}`);
      const data = await res.json();
      setResults(data);
      setShowList(data.length > 0);
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.warn('[AddressSearch] search error:', err.message);
        setResults([]);
        setShowList(false);
      }
    } finally {
      setSearching(false);
    }
  }, []);

  // ── Debounced input handler ─────────────────────────────────────────────────
  const handleChangeText = useCallback((text) => {
    onChange?.(text);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(text), DEBOUNCE_MS);
  }, [onChange, search]);

  // ── Result tap ──────────────────────────────────────────────────────────────
  const handleSelect = useCallback((item) => {
    const parsed = parseNominatim(item);
    setShowList(false);
    setResults([]);
    onChange?.(parsed.street);
    onSelect?.(parsed);
  }, [onChange, onSelect]);

  // ── Clear ───────────────────────────────────────────────────────────────────
  const handleClear = useCallback(() => {
    onChange?.('');
    setResults([]);
    setShowList(false);
    abortRef.current?.abort();
  }, [onChange]);

  // ── "Use my location" ───────────────────────────────────────────────────────
  const handleUseLocation = useCallback(async () => {
    setLocating(true);
    try {
      // Request permission
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Location Access Denied',
          'Enable location permissions in Settings to use this feature.',
        );
        return;
      }

      // Get current position (balanced accuracy — fast + good enough for an address)
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const { latitude: lat, longitude: lng } = pos.coords;

      // Reverse geocode via Nominatim
      const url =
        `https://nominatim.openstreetmap.org/reverse` +
        `?lat=${lat}&lon=${lng}&format=json&addressdetails=1`;

      const res = await fetch(url, { headers: NOMINATIM_HEADERS });
      if (!res.ok) throw new Error(`Reverse geocode ${res.status}`);

      const data = await res.json();
      const parsed = parseNominatim({ ...data, lat, lon: lng });

      onChange?.(parsed.street);
      onSelect?.(parsed);
      setShowList(false);
      setResults([]);
    } catch (err) {
      console.warn('[AddressSearch] locate error:', err.message);
      Alert.alert('Location Error', 'Could not determine your address. Please type it manually.');
    } finally {
      setLocating(false);
    }
  }, [onChange, onSelect]);

  // ── Cleanup on unmount ──────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      clearTimeout(debounceRef.current);
      abortRef.current?.abort();
    };
  }, []);

  // ─── Render ─────────────────────────────────────────────────────────────────
  return (
    <View style={styles.root}>
      {/* Input row */}
      <View style={styles.inputRow}>
        <MapPin size={16} color={Colors.primary} strokeWidth={2.5} style={styles.icon} />

        <TextInput
          style={styles.input}
          value={value}
          onChangeText={handleChangeText}
          placeholder={placeholder}
          placeholderTextColor={Colors.textMuted}
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="search"
        />

        {/* Inline loading or clear */}
        {searching ? (
          <ActivityIndicator size="small" color={Colors.primary} style={styles.iconRight} />
        ) : value.length > 0 ? (
          <TouchableOpacity onPress={handleClear} style={styles.iconRight} hitSlop={8}>
            <X size={16} color={Colors.textMuted} strokeWidth={2.5} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* "Use my location" button */}
      <TouchableOpacity
        style={styles.locateBtn}
        onPress={handleUseLocation}
        disabled={locating}
        activeOpacity={0.75}
      >
        {locating ? (
          <ActivityIndicator size="small" color={Colors.primary} />
        ) : (
          <Navigation size={14} color={Colors.primary} strokeWidth={2.5} />
        )}
        <Text style={styles.locateBtnText}>
          {locating ? 'Detecting location…' : 'Use my current location'}
        </Text>
      </TouchableOpacity>

      {/* Suggestions dropdown */}
      {showList && results.length > 0 && (
        <View style={styles.dropdown}>
          <FlatList
            data={results}
            keyExtractor={(item) => item.place_id?.toString() ?? item.display_name}
            keyboardShouldPersistTaps="handled"
            scrollEnabled={false}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            renderItem={({ item }) => {
              // Split display_name for a two-line layout
              const parts  = item.display_name?.split(', ') ?? [];
              const primary = parts.slice(0, 2).join(', ');
              const secondary = parts.slice(2).join(', ');

              return (
                <TouchableOpacity
                  style={styles.resultItem}
                  onPress={() => handleSelect(item)}
                  activeOpacity={0.7}
                >
                  <View style={styles.resultPin}>
                    <MapPin size={13} color={Colors.primary} strokeWidth={2.5} />
                  </View>
                  <View style={styles.resultText}>
                    <Text style={styles.resultPrimary} numberOfLines={1}>
                      {primary}
                    </Text>
                    {secondary ? (
                      <Text style={styles.resultSecondary} numberOfLines={1}>
                        {secondary}
                      </Text>
                    ) : null}
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        </View>
      )}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: {
    // Needs to sit on top of siblings when dropdown is open
    zIndex: 10,
  },

  // ── Input ────────────────────────────────────────────────────────────────────
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.background,
    gap: 8,
  },
  icon: {
    flexShrink: 0,
  },
  input: {
    flex: 1,
    fontSize: FontSizes.base,
    color: Colors.textPrimary,
    paddingVertical: 0, // removes extra Android padding
  },
  iconRight: {
    flexShrink: 0,
    padding: 2,
  },

  // ── Locate button ─────────────────────────────────────────────────────────────
  locateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: Spacing.xs,
    paddingVertical: 6,
    paddingHorizontal: 2,
    alignSelf: 'flex-start',
  },
  locateBtnText: {
    fontSize: FontSizes.xs,
    fontWeight: '700',
    color: Colors.primary,
  },

  // ── Dropdown ──────────────────────────────────────────────────────────────────
  dropdown: {
    marginTop: 4,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    ...Shadow.md,
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    gap: 10,
  },
  resultPin: {
    marginTop: 2,
    flexShrink: 0,
  },
  resultText: {
    flex: 1,
  },
  resultPrimary: {
    fontSize: FontSizes.sm,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  resultSecondary: {
    fontSize: FontSizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  separator: {
    height: 1,
    backgroundColor: Colors.borderLight,
    marginHorizontal: Spacing.md,
  },
});
