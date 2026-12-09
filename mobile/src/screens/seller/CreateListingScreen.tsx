import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { createListing } from '@/api/livestock';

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

export default function CreateListingScreen() {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [location, setLocation] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [animalType, setAnimalType] = useState('cow');
  const [breed, setBreed] = useState('');
  const [milk, setMilk] = useState('');
  const [age, setAge] = useState('');
  const [ageUnit, setAgeUnit] = useState('months');
  const [weight, setWeight] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!name.trim()) { Alert.alert('Required', 'Enter a listing title.'); return; }
    if (!description.trim()) { Alert.alert('Required', 'Enter a description.'); return; }
    if (!price || isNaN(Number(price)) || Number(price) <= 0) {
      Alert.alert('Required', 'Enter a valid price in ₹.'); return;
    }
    if (!location.trim()) { Alert.alert('Required', 'Enter a location.'); return; }
    if (!imageUrl.trim() || !/^https?:\/\//i.test(imageUrl.trim())) {
      Alert.alert('Required', 'Enter a valid image URL starting with http:// or https://'); return;
    }

    setSubmitting(true);
    const result = await createListing({
      name: name.trim(),
      description: description.trim(),
      price: Number(price),
      location: location.trim(),
      images: [imageUrl.trim()],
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

    if (result.ok && result.data.success) {
      Alert.alert(
        'Submitted!',
        'Your listing is under review and will go live once approved.',
        [{ text: 'OK', onPress: () => {
          setName(''); setDescription(''); setPrice(''); setLocation('');
          setImageUrl(''); setBreed(''); setMilk(''); setAge(''); setWeight('');
        }}]
      );
    } else {
      const msg = result.ok ? result.data.error : result.error;
      Alert.alert('Error', msg || 'Could not submit listing. Please try again.');
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>List an Animal</Text>
        <Text style={styles.headerSub}>Your listing will be reviewed before going live</Text>
      </View>

      <ScrollView contentContainerStyle={styles.form} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Basic info */}
        <Text style={styles.section}>Basic Information</Text>
        <InputRow label="Title *" value={name} setter={setName} placeholder="e.g. Murrah Buffalo, 4 yrs, 18 L/day" />
        <InputRow label="Description *" value={description} setter={setDescription} placeholder="Describe the animal — health, feeding, history…" multiline />
        <InputRow label="Price (₹) *" value={price} setter={setPrice} placeholder="e.g. 85000" numeric />
        <InputRow label="Location *" value={location} setter={setLocation} placeholder="City, District, State" />
        <InputRow label="Image URL *" value={imageUrl} setter={setImageUrl} placeholder="https://…  (upload photo to WhatsApp/Drive first)" />

        {/* Animal details */}
        <Text style={styles.section}>Animal Details</Text>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Type *</Text>
          <View style={styles.chipRow}>
            {ANIMAL_TYPES.map((t) => (
              <TouchableOpacity
                key={t.id}
                style={[styles.chip, animalType === t.id && styles.chipActive]}
                onPress={() => setAnimalType(t.id)}
              >
                <Text style={[styles.chipText, animalType === t.id && styles.chipTextActive]}>{t.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <InputRow label="Breed" value={breed} setter={setBreed} placeholder="e.g. Murrah, Sahiwal, Jamunapari" />
        <InputRow label="Milk yield (L/day)" value={milk} setter={setMilk} placeholder="Leave blank for non-dairy" numeric />

        <View style={styles.row}>
          <View style={{ flex: 2 }}>
            <InputRow label="Age" value={age} setter={setAge} placeholder="e.g. 36" numeric />
          </View>
          <View style={{ flex: 1, marginLeft: 10, marginTop: 2 }}>
            <Text style={styles.inputLabel}>Unit</Text>
            <View style={styles.unitRow}>
              {AGE_UNITS.map((u) => (
                <TouchableOpacity
                  key={u}
                  style={[styles.unitBtn, ageUnit === u && styles.unitBtnActive]}
                  onPress={() => setAgeUnit(u)}
                >
                  <Text style={[styles.unitText, ageUnit === u && styles.unitTextActive]}>{u}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        <InputRow label="Weight (kg)" value={weight} setter={setWeight} placeholder="e.g. 450" numeric />

        <TouchableOpacity
          style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          <Text style={styles.submitBtnText}>
            {submitting ? 'Submitting…' : '✅ Submit for Review'}
          </Text>
        </TouchableOpacity>

        <Text style={styles.note}>
          After submission, an admin will review your listing before it goes live. Expect approval within 24 hours.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  header: { backgroundColor: '#15803d', paddingTop: 56, paddingHorizontal: 16, paddingBottom: 14 },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#fff' },
  headerSub: { fontSize: 13, color: '#bbf7d0', marginTop: 2 },
  form: { padding: 16, paddingBottom: 48 },
  section: { fontSize: 13, fontWeight: '700', color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 16, marginBottom: 10 },
  inputGroup: { marginBottom: 12 },
  inputLabel: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 4 },
  input: {
    borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#111827',
    backgroundColor: '#fff',
  },
  inputMulti: { height: 80 },
  row: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20,
    backgroundColor: '#f3f4f6', borderWidth: 1, borderColor: '#e5e7eb',
  },
  chipActive: { backgroundColor: '#dcfce7', borderColor: '#16a34a' },
  chipText: { fontSize: 13, color: '#6b7280', fontWeight: '500' },
  chipTextActive: { color: '#15803d', fontWeight: '700' },
  unitRow: { flexDirection: 'row', gap: 6, marginTop: 2 },
  unitBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 10, backgroundColor: '#f3f4f6', borderWidth: 1, borderColor: '#e5e7eb' },
  unitBtnActive: { backgroundColor: '#dcfce7', borderColor: '#16a34a' },
  unitText: { fontSize: 11, color: '#6b7280', fontWeight: '500' },
  unitTextActive: { color: '#15803d', fontWeight: '700' },
  submitBtn: { backgroundColor: '#16a34a', borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 20 },
  submitBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  note: { fontSize: 12, color: '#9ca3af', textAlign: 'center', marginTop: 12, lineHeight: 18 },
});
