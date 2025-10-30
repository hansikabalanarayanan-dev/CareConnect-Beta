import React, { useEffect, useState, useRef, useMemo } from "react";
import { View, Text, StyleSheet, TextInput, FlatList, TouchableOpacity, Alert, Platform, StatusBar, ActivityIndicator, Modal, Pressable, Linking, ScrollView } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { useTranslation } from "react-i18next";
import themeFile from "../../theme";
import { searchClinics } from "../../api/clinics";
import specialtyMatcher from "../../utils/specialtyMatcher";
import { normalizeCity } from "../../utils/locationNormalizer";
export default function LandingScreen() {
    const { t, i18n } = useTranslation();

    const [username, setUsername] = useState<string | null>(null);
    const [specialty, setSpecialty] = useState("");
    const [location, setLocation] = useState("");
    const [results, setResults] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const searchSeqRef = useRef(0);
    const [modalVisible, setModalVisible] = useState(false);
    const [selectedClinic, setSelectedClinic] = useState<any | null>(null);
    const [searchError, setSearchError] = useState<string | null>(null);

    useEffect(() => {
        const fetchUser = async () => {
            const userData = await AsyncStorage.getItem("user");
            if (userData) {
                const parsed = JSON.parse(userData);
                setUsername(parsed.username);
            }
        };
        fetchUser();
        return () => {
            if (debounceRef.current) clearTimeout(debounceRef.current);
        };
    }, []);

    const handleUseCurrentLocation = async () => {
        try {
            let { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== "granted") {
                Alert.alert(t("permissionDenied") || "Permission Denied", t("locationPermissionRequired") || "Location permission is required to use current location.");
                return;
            }

            let currentLocation = await Location.getCurrentPositionAsync({});
            const { latitude, longitude } = currentLocation.coords;
            try {
                const geos = await Location.reverseGeocodeAsync({ latitude, longitude });
                if (geos && geos.length > 0) {
                    const place = geos[0];
                    const cityName = place.city || place.subregion || place.region || '';
                    const region = place.region || '';
                    const locString = cityName ? (region ? `${cityName}, ${region}` : cityName) : `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
                    setLocation(locString);
                    performSearchWithQuery(specialty, cityName, region);
                    return;
                }
            } catch (e) {
                console.warn('reverse geocode failed', e);
            }

            setLocation(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
        } catch (error) {
            console.error(error);
            Alert.alert(t("error") || "Error", t("locationFailed") || "Could not get current location. Try again.");
        }
    };

    const performSearchWithQuery = async (q: string, city?: string, state?: string) => {
        const seq = ++searchSeqRef.current;
        setLoading(true);
        try {
            setSearchError(null);
            const data = await searchClinics(q || "", { city: city || undefined, state: state || undefined, timeoutMs: 8000, retries: 2 });
            if (seq !== searchSeqRef.current) return;
            setResults(data);
        } catch (err: any) {
            console.error("Search error", err);
            if (seq !== searchSeqRef.current) return;
            if (err.name === 'AbortError' || String(err).toLowerCase().includes('timed out')) {
                setSearchError(t('searchTimeout') || 'Search timed out. Is the backend running?');
            } else {
                setSearchError(t('searchFailed') || 'Search failed. Make sure the backend is running.');
            }
        } finally {
            if (seq === searchSeqRef.current) setLoading(false);
        }
    };

    const handleSearchPress = () => {
        if (debounceRef.current) {
            clearTimeout(debounceRef.current);
            debounceRef.current = null;
        }
        let city: string | undefined = undefined;
        let state: string | undefined = undefined;
        if (location && location.includes(',')) {
            const parts = location.split(',').map(p => p.trim());
            city = parts[0] || undefined;
            state = parts[1] || undefined;
        }
        const mapped = specialtyMatcher.mapInputToCanonical(specialty) || mapSpecialtyInputToCanonical(specialty) || specialty;
        const normalizedCity = city ? (normalizeCity(city) || city) : undefined;
        performSearchWithQuery(mapped, normalizedCity, state);
    };
    const translateSpecialty = (spec?: string) => {
        if (!spec) return '';
        const key = String(spec).toLowerCase().replace(/[^a-z0-9]+/g, '_');
        const translated = t(`specialties.${key}`);
        if (translated && !translated.includes('specialties.')) return translated;
        return spec;
    };

    const localizedToEnglishSpecialty = useMemo(() => {
        try {
            const obj: any = t('specialties', { returnObjects: true });
            const map = new Map<string, string>();
            if (obj && typeof obj === 'object') {
                Object.keys(obj).forEach((k) => {
                    const localized = String(obj[k] || '').trim();
                    if (!localized) return;
                    const norm = localized.toLowerCase().replace(/[^\p{L}0-9]+/gu, '').trim();
                    const enLabel = i18n.getResource('en', 'translation', `specialties.${k}`) || obj[k];
                    map.set(norm, String(enLabel));
                });
            }
            return map;
        } catch (e) {
            return new Map();
        }
    }, [t, i18n]);

    const mapSpecialtyInputToCanonical = (input?: string) => {
        if (!input) return input;
        const normInput = String(input).toLowerCase().replace(/[^\p{L}0-9]+/gu, '').trim();
        if (localizedToEnglishSpecialty.has(normInput)) return localizedToEnglishSpecialty.get(normInput) || input;
        return input;
    };

    const renderModalRow = (labelKey: string, value: any) => {
        if (value === undefined || value === null) return null;
        let display = value;
        if (Array.isArray(value)) display = value.join(', ');
        if (typeof value === 'boolean') display = value ? t('yes') : t('no');
        return (
            <View style={{ marginTop: 8 }} key={labelKey}>
                <Text style={{ fontWeight: '700' }}>{t(labelKey)}</Text>
                <Text style={styles.modalText}>{String(display)}</Text>
            </View>
        );
    };

    const header = useMemo(() => (
        <>
            <View style={{ height: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 40 }} />
            <Text style={styles.title}>{username ? t("welcome", { username }) : (t("welcome") || `Welcome${username ? `, ${username}` : ""}!`)}</Text>
            <Text style={styles.subtitle}>
                {i18n.exists('landingIntro') ? t('landingIntro') : "Find healthcare providers who understand you. All providers in our database accept Medicare and Medicaid and offer translation services in many languages. Enter a specialty in the field below to search."}
            </Text>


            <View style={styles.headerContainer}>
                <TextInput
                    style={styles.input}
                    placeholder={t("specialty") || "Specialty"}
                    placeholderTextColor={themeFile.colors.placeholder}
                    value={specialty}
                    onChangeText={(text) => {
                        setSpecialty(text);
                        if (debounceRef.current) clearTimeout(debounceRef.current)
                        const loc = (location || '').trim();
                        let city: string | undefined = undefined;
                        let state: string | undefined = undefined;
                        if (loc) {
                            if (loc.includes(',')) {
                                const parts = loc.split(',').map(p => p.trim());
                                city = parts[0] || undefined;
                                state = parts[1] || undefined;
                            } else {
                                city = loc;
                            }
                        }
                        const mapped = specialtyMatcher.mapInputToCanonical(text) || mapSpecialtyInputToCanonical(text) || text;
                        debounceRef.current = setTimeout(() => performSearchWithQuery(mapped, city, state), 300);
                    }}
                    returnKeyType="search"
                    onSubmitEditing={handleSearchPress}
                />
                <TextInput
                    style={styles.input}
                    placeholder={t("enterLocation") || "Enter location"}
                    placeholderTextColor={themeFile.colors.placeholder}
                    value={location}
                    onChangeText={(text) => {
                        setLocation(text);
                        if (debounceRef.current) clearTimeout(debounceRef.current);
                        const loc = (text || '').trim();
                        let city: string | undefined = undefined;
                        let state: string | undefined = undefined;
                        if (loc) {
                            if (loc.includes(',')) {
                                const parts = loc.split(',').map(p => p.trim());
                                city = parts[0] || undefined;
                                state = parts[1] || undefined;
                            } else {
                                city = loc;
                            }
                        }
                        const mapped = specialtyMatcher.mapInputToCanonical(specialty) || mapSpecialtyInputToCanonical(specialty) || specialty;
                        const normalizedCity = city ? (normalizeCity(city) || city) : undefined;
                        debounceRef.current = setTimeout(() => performSearchWithQuery(mapped, normalizedCity, state), 300);
                    }}
                    onSubmitEditing={handleSearchPress}
                />

                <TouchableOpacity style={styles.locationButton} onPress={handleUseCurrentLocation}>
                    <Text style={styles.locationButtonText}>{t("useCurrentLocation") || "Use Current Location"}</Text>
                </TouchableOpacity>

                <TouchableOpacity style={[styles.locationButton, styles.searchButton]} onPress={handleSearchPress}>
                    <Text style={styles.locationButtonText}>{t("search") || "Search"}</Text>
                </TouchableOpacity>

                {loading ? (
                    <ActivityIndicator size="small" color={themeFile.colors.primary} style={{ marginVertical: 8 }} />
                ) : null}
                {searchError ? (
                    <View style={{ marginTop: 8, padding: 10, backgroundColor: '#ffe8e8', borderRadius: 8 }}>
                        <Text style={{ color: themeFile.colors.muted }}>{searchError}</Text>
                        <TouchableOpacity style={{ marginTop: 8 }} onPress={() => {
                            let city: string | undefined = undefined;
                            let state: string | undefined = undefined;
                            const loc = (location || '').trim();
                            if (loc) {
                                if (loc.includes(',')) {
                                    const parts = loc.split(',').map(p => p.trim());
                                    city = parts[0] || undefined;
                                    state = parts[1] || undefined;
                                } else {
                                    city = loc;
                                }
                            }
                            performSearchWithQuery(specialty, city, state);
                        }}>
                            <Text style={{ color: themeFile.colors.primary, fontWeight: '700' }}>{t('retry') || 'Retry'}</Text>
                        </TouchableOpacity>
                    </View>
                ) : null}
            </View>

            <View style={{ width: '100%', marginTop: 8, marginBottom: 8 }}>
                <Text style={{ fontSize: 18, fontWeight: '700', color: themeFile.colors.primary }}>{t('searchResults') || 'Search Results'}</Text>
                <Text style={{ color: themeFile.colors.muted, marginTop: 4 }}>{t('resultsCount', { count: results.length }) || `${results.length} results`}</Text>
            </View>
        </>
    ), [username, specialty, location, loading, t, handleUseCurrentLocation, handleSearchPress, results.length]);

    return (
        <View style={styles.container}>
            <FlatList
                data={results}
                stickyHeaderIndices={[0]}
                keyExtractor={(item, index) => (item.id ? String(item.id) : String(index))}
                renderItem={({ item }) => (
                    <TouchableOpacity
                        onPress={() => {
                            setSelectedClinic(item);
                            setModalVisible(true);
                        }}
                        activeOpacity={0.8}
                        style={styles.resultRow}
                    >
                        <Text style={styles.resultName}>{item.name}</Text>
                        <Text style={styles.resultMeta}>{item.specialty}</Text>
                    </TouchableOpacity>
                )}
                ListHeaderComponent={header}
                ListEmptyComponent={() => !loading ? <Text style={{ marginTop: 8 }}>{t('noResults') || 'No results'}</Text> : null}
                contentContainerStyle={{ paddingBottom: 140 }}
                keyboardShouldPersistTaps="always"
                style={{ flex: 1, width: '100%' }}
                bounces={true}
                overScrollMode={'always'}
            />


            <Modal
                visible={modalVisible}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>{selectedClinic?.name}</Text>
                        <ScrollView>
                            {renderModalRow('label.name', selectedClinic?.name)}
                            {renderModalRow('label.specialty', translateSpecialty(selectedClinic?.specialty))}
                            {selectedClinic?.address ? (
                                <View style={{ marginTop: 8 }}>
                                    <Text style={{ fontWeight: '700' }}>{t('label.address')}</Text>
                                    <Text style={styles.modalText}>{selectedClinic.address}</Text>
                                </View>
                            ) : null}

                            {selectedClinic?.phone ? (
                                <Pressable onPress={() => Linking.openURL(`tel:${selectedClinic.phone}`)} style={{ marginTop: 8 }}>
                                    <Text style={[styles.modalText, { color: themeFile.colors.primary }]}>{selectedClinic.phone}</Text>
                                </Pressable>
                            ) : null}

                            {selectedClinic?.email ? (
                                <Pressable onPress={() => Linking.openURL(`mailto:${selectedClinic.email}`)} style={{ marginTop: 8 }}>
                                    <Text style={[styles.modalText, { color: themeFile.colors.primary }]}>{selectedClinic.email}</Text>
                                </Pressable>
                            ) : null}

                            {selectedClinic?.website ? (
                                <Pressable onPress={() => Linking.openURL(String(selectedClinic.website))} style={{ marginTop: 8 }}>
                                    <Text style={[styles.modalText, { color: themeFile.colors.primary }]}>{selectedClinic.website}</Text>
                                </Pressable>
                            ) : null}

                            <View style={{ marginTop: 10 }}>
                                <Text style={{ fontWeight: '700', marginBottom: 6 }}>{t('moreInfo') || 'More info'}</Text>
                                {(() => {
                                    const extras: any = { ...selectedClinic };
                                    delete extras.name;
                                    delete extras.specialty;
                                    delete extras.address;
                                    delete extras.phone;
                                    delete extras.website;
                                    delete extras.email;
                                    if (Object.prototype.hasOwnProperty.call(extras, 'translation_services')) delete extras.translation_services;
                                    const keys = Object.keys(extras).filter(k => extras[k] !== undefined && extras[k] !== null && String(extras[k]).trim() !== "");
                                    if (keys.length === 0) return <Text style={styles.modalText}>{t('noExtraInfo') || 'No additional information'}</Text>;
                                    return keys.map((k) => {
                                        const labelKey = `label.${k}`;
                                        let val = extras[k];
                                        if (Array.isArray(val)) val = val.join(', ');
                                        if (typeof val === 'boolean') val = val ? t('yes') : t('no');
                                        return (
                                            <View key={k} style={{ marginTop: 6 }}>
                                                <Text style={{ fontWeight: '700' }}>{t(labelKey) || k}</Text>
                                                <Text style={[styles.modalText, { fontSize: 12 }]}>{String(val)}</Text>
                                            </View>
                                        );
                                    });
                                })()}
                            </View>
                        </ScrollView>

                        <Pressable style={styles.modalClose} onPress={() => setModalVisible(false)}>
                            <Text style={{ color: themeFile.colors.white, fontWeight: '700' }}>{t('close') || 'Close'}</Text>
                        </Pressable>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: themeFile.colors.white,
        paddingVertical: 70,
        paddingBottom: 70,
        paddingHorizontal: 20,
        alignItems: "center",
    },
    title: {
        fontSize: 28,
        fontWeight: "700",
        color: themeFile.colors.primary,
        marginBottom: 8,
        textAlign: "center"
    },
    subtitle: {
        fontSize: 16,
        color: themeFile.colors.muted,
        marginBottom: 20,
        textAlign: "center"
    },
    input: {
        width: "100%",
        padding: 12,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: themeFile.colors.mid,
        backgroundColor: themeFile.colors.white,
        color: themeFile.colors.text,
        marginBottom: 12,
    },
    locationButton: {
        width: "100%",
        padding: 16,
        borderRadius: 8,
        backgroundColor: themeFile.colors.primary,
        alignItems: "center",
        marginBottom: 15,
    },
    searchButton: {
        backgroundColor: themeFile.colors.mid,
    },
    locationButtonText: {
        color: themeFile.colors.white,
        fontWeight: "700",
        fontSize: 16,
    },
    resultRow: {
        width: '100%',
        padding: 12,
        borderBottomWidth: 1,
        borderBottomColor: themeFile.colors.card || '#eee',
        backgroundColor: themeFile.colors.white,
    },
    resultName: {
        fontSize: 16,
        fontWeight: '600',
        color: themeFile.colors.text,
    },
    resultMeta: {
        fontSize: 13,
        color: themeFile.colors.muted,
        marginTop: 4,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: '#80000000',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalContent: {
        width: '100%',
        maxHeight: '80%',
        backgroundColor: themeFile.colors.white,
        borderRadius: 12,
        padding: 18,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 5,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: themeFile.colors.primary,
        marginBottom: 8,
    },
    modalText: {
        fontSize: 14,
        color: themeFile.colors.text,
    },
    modalClose: {
        marginTop: 16,
        alignSelf: 'stretch',
        padding: 12,
        backgroundColor: themeFile.colors.primary,
        borderRadius: 8,
        alignItems: 'center',
    },
    headerContainer: {
        width: '100%',
    },
    resultsContainer: {
        width: '100%',
        flex: 1,
    },
});