import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as SecureStore from 'expo-secure-store';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '@/navigation/AppNavigator';
import { fetchListingById, updateListing } from '@/api/livestock';

type EditRoute = RouteProp<RootStackParamList, 'EditListing'>;
type Nav = StackNavigationProp<RootStackParamList>;

const MAX_IMAGES = 4;
const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? '';

const ANIMAL_TYPES = [
  { id: 'cow', label: 'Cow 🐄' },
  { id: 'buffalo', label: 'Buffalo 🐃' },
  { id: 'goat', label: 'Goat 🐐' },
  { id: 'sheep', label: 'Sheep 🐑' },
  { id: 'poultry', label: 'Poultry 🐓' },
  { id: 'other', label: 'Other 🐾' },
];

const AGE_UNITS = ['months', 'years'];

type Field = { label: string; value: string; setter: (v: string) => void; placeholder: string; numeric?: boolean; multiline?: boolean };

function InputRow({ label, value, setter, placeholder, numeric, multiline }: Field) {
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>{label}</Text>
      <TextInput
        style={[styles.input, multiline && styles.inputMulti]}
        value={value}
        onChangeText={setter}
        placeholder={placeholder}
        placeholderTextColor="#9ca3af"
        keyboardType={numeric ? 'numeric' : 'default'}
        multiline={multiline}
        numberOfLines={multiline ? 3 : 1}
        textAlignVertical={multiline ? 'top' : 'center'}
      />
    </View>
  );
}

async function uploadImage(uri: string): Promise<string> {
  const token = await SecureStore.getItemAsync('access_token');
  const fileName = uri.split('/').pop() ?? 'photo.jpg';
  const ext = fileName.split('.').pop()?.toLowerCase() ?? 'jpg';
  const mimeMap: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
  const type = mimeMap[ext] ?? 'image/jpeg';
  const form = new FormData();
  form.append('image', { uri, type, name: fileName } as unknown as Blob);
  const res = await fetch(`${API_BASE}/api/upload`, {
    method: 'POST',
    headers: { Authorization: token ? `Bearer ${token}` : '' },
    body: form,
  });
  if (!res.ok) throw new Error('Upload failed');
  const j = await res.json();
  if (!j.url) throw new Error('No URL returned');
  return j.url as string;
}

export default function EditListingScreen() {
  const route = useRoute<EditRoute>();
  const navigation = useNavigation<Nav>();
  const { listingId } = route.params;

  const [prefilling, setPrefilling] = useState(true);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [location, setLocation] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);
  const [animalType, setAnimalType] = useState('cow');
  const [breed, setBreed] = useState('');
  const [milk, setMilk] = useState('');
  const [age, setAge] = useState('');
  const [ageUnit, setAgeUnit] = useState('months');
  const [weight, setWeight] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const prefill = useCallback(async () => {
    const result = await fetchListingById(listingId);
    if (!result.ok || !result.data.data?.listing) {
      Alert.alert('Error', 'Could not load listing for editing.');
      navigation.goBack();
      return;
    }
    const L = result.data.data.listing;
    const spec = (L.specifications ?? {}) as Record<string, unknown>;
    setName(L.name ?? '');
    setDescription(L.description ?? '');
    setPrice(String(L.price ?? ''));
    setLocation(L.location ?? '');
    setImages(Array.isArray(L.images) ? L.images : []);
    setAnimalType((spec.animalType as string) ?? 'cow');
    setBreed((spec.breed as string) ?? '');
    setMilk(spec.milkYieldPerDay != null ? String(spec.milkYieldPerDay) : '');
    setAge(spec.age != null ? String(spec.age) : '');
    setAgeUnit((spec.ageUnit as string) ?? 'months');
    setWeight(spec.weight != null ? String(spec.weight) : '');
    setPrefilling(false);
  }, [listingId, navigation]);

  useEffect(() => { prefill(); }, [prefill]);

  const pickImage = async () => {
    if (images.length >= MAX_IMAGES) {
      Alert.alert('Limit reached', `You can add up to ${MAX_IMAGES} photos.`);
      return;
    }
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow photo library access to add images.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    const slotIdx = images.length;
    setUploadingIdx(slotIdx);
    try {
      const url = await uploadImage(asset.uri);
      setImages((prev) => [...prev, url]);
    } catch (e: unknown) {
      Alert.alert('Upload failed', e instanceof Error ? e.message : 'Could not upload photo. Try again.');
    } finally {
      setUploadingIdx(null);
    }
  };

  const removeImage = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async () => {
    if (!name.trim()) { Alert.alert('Required', 'Enter a listing title.'); return; }
    if (!description.trim()) { Alert.alert('Required', 'Enter a description.'); return; }
    if (!price || isNaN(Number(price)) || Number(price) <= 0) {
      Alert.alert('Required', 'Enter a valid price in ₹.'); return;
    }
    if (!location.trim()) { Alert.alert('Required', 'Enter a location.'); return; }
    if (images.length === 0) {
      Alert.alert('Required', 'Add at least one photo of the animal.'); return;
    }
    setSubmitting(true);
    const result = await updateListing(listingId, {
      name: name.trim(),
      description: description.trim(),
      price: Number(price),
      location: location.trim(),
      images,
      specifications: {
        animalType,
        breed: breed.trim() || undefined,
        milkYieldPerDay: milk ? Number(milk) : undefined,
        age: age ? Number(age) : undefined,
        ageUnit,
        weight: weight ? Number(weight) : undefined,
      },
    });
    setSubmitting(false);
    if (result.ok && result.data?.success) {
      Alert.alert('Updated!', 'Your listing is back under review and will go live once approved.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } else {
      const msg = result.ok ? result.data?.error : (result as { error?: string }).error;
      Alert.alert('Error', msg || 'Could not update listing. Please try again.');
    }
  };

  if (prefilling) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#16a34a" />
        <Text style={styles.loadingText}>Loading listing…</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.heading}>Edit Listing</Text>
        <Text style={styles.sub}>Updates go back to review — usually live within 2 hours.</Text>

        {/* Animal type */}
        <Text style={styles.sectionLabel}>Animal type *</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.typeRow}>
          {ANIMAL_TYPES.map((t) => (
            <TouchableOpacity
              key={t.id}
              style={[styles.typeChip, animalType === t.id && styles.typeChipActive]}
              onPress={() => setAnimalType(t.id)}
            >
              <Text style={[styles.typeChipText, animalType === t.id && styles.typeChipTextActive]}>{t.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Core fields */}
        <InputRow label="Listing title *" value={name} setter={setName} placeholder="e.g. Murrah Buffalo, 3 years old" />
        <InputRow label="Description *" value={description} setter={setDescription} placeholder="Breed, health, lactation, reason for selling…" multiline />
        <InputRow label="Price (₹) *" value={price} setter={setPrice} placeholder="e.g. 85000" numeric />
        <InputRow label="Location *" value={location} setter={setLocation} placeholder="City, District, State" />

        {/* Specs */}
        <Text style={styles.sectionLabel}>Specifications</Text>
        <InputRow label="Breed" value={breed} setter={setBreed} placeholder="e.g. Murrah, Sahiwal, Gir" />
        <InputRow label="Milk yield (litres/day)" value={milk} setter={setMilk} placeholder="e.g. 12" numeric />
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <InputRow label="Age" value={age} setter={setAge} placeholder="e.g. 36" numeric />
          </View>
          <View style={styles.unitPicker}>
            <Text style={styles.inputLabel}>Unit</Text>
            <View style={styles.unitRow}>
              {AGE_UNITS.map((u) => (
                <TouchableOpacity key={u} style={[styles.unitChip, ageUnit === u && styles.unitChipActive]} onPress={() => setAgeUnit(u)}>
                  <Text style={[styles.unitChipText, ageUnit === u && styles.unitChipTextActive]}>{u}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
        <InputRow label="Weight (kg)" value={weight} setter={setWeight} placeholder="e.g. 450" numeric />

        {/* Photos */}
        <Text style={styles.sectionLabel}>Photos * (up to {MAX_IMAGES})</Text>
        <View style={styles.imageRow}>
          {images.map((uri, idx) => (
            <View key={idx} style={styles.imageSlot}>
              <Image source={{ uri }} style={styles.imageThumb} />
              <TouchableOpacity style={styles.removeBtn} onPress={() => removeImage(idx)}>
                <Text style={styles.removeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>
          ))}
          {uploadingIdx !== null && (
            <View style={[styles.imageSlot, styles.imagePlaceholder]}>
              <ActivityIndicator color="#16a34a" />
            </View>
          )}
          {images.length < MAX_IMAGES && uploadingIdx === null && (
            <TouchableOpacity style={[styles.imageSlot, styles.imagePlaceholder]} onPress={pickImage}>
              <Text style={styles.addPhotoText}>+ Photo</Text>
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          <Text style={styles.submitBtnText}>
            {submitting ? 'Saving…' : '✏️ Update Listing'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingText: { color: '#6b7280', fontSize: 14 },
  scroll: { padding: 16, paddingBottom: 48 },
  heading: { fontSize: 22, fontWeight: '800', color: '#111827', marginBottom: 4 },
  sub: { fontSize: 13, color: '#6b7280', marginBottom: 20 },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: '#374151', marginTop: 16, marginBottom: 8 },
  typeRow: { flexDirection: 'row', marginBottom: 4 },
  typeChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#f3f4f6', borderWidth: 1, borderColor: '#e5e7eb', marginRight: 8 },
  typeChipActive: { backgroundColor: '#dcfce7', borderColor: '#16a34a' },
  typeChipText: { fontSize: 13, color: '#374151' },
  typeChipTextActive: { color: '#15803d', fontWeight: '700' },
  inputGroup: { marginBottom: 12 },
  inputLabel: { fontSize: 12, fontWeight: '600', color: '#374151', marginBottom: 4 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#111827' },
  inputMulti: { minHeight: 80, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: 12 },
  unitPicker: { width: 110 },
  unitRow: { flexDirection: 'row', gap: 6, marginTop: 2 },
  unitChip: { flex: 1, paddingVertical: 8, borderRadius: 8, backgroundColor: '#f3f4f6', borderWidth: 1, borderColor: '#e5e7eb', alignItems: 'center' },
  unitChipActive: { backgroundColor: '#dcfce7', borderColor: '#16a34a' },
  unitChipText: { fontSize: 12, color: '#374151' },
  unitChipTextActive: { color: '#15803d', fontWeight: '700' },
  imageRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  imageSlot: { width: 80, height: 80, borderRadius: 10, overflow: 'hidden' },
  imageThumb: { width: '100%', height: '100%' },
  imagePlaceholder: { backgroundColor: '#f3f4f6', borderWidth: 1.5, borderColor: '#e5e7eb', borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center' },
  removeBtn: { position: 'absolute', top: 2, right: 2, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 10, width: 20, height: 20, justifyContent: 'center', alignItems: 'center' },
  removeBtnText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  addPhotoText: { fontSize: 12, color: '#6b7280', fontWeight: '600' },
  submitBtn: { backgroundColor: '#16a34a', borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  submitBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
