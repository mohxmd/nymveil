<script lang="ts">
  import * as Field from "@nymveil/ui/field";
  import { Input } from "@nymveil/ui/input";
</script>

<Field.Group class="max-w-sm">
  <Field.Field>
    <Field.Label for="field-name">Name</Field.Label>
    <Input id="field-name" placeholder="Sara" aria-describedby="field-name-hint" />
    <Field.Description id="field-name-hint">Shown to people you write to.</Field.Description>
  </Field.Field>
  <Field.Field data-invalid="true">
    <Field.Label for="field-email">Email</Field.Label>
    <Input id="field-email" value="sara@" aria-invalid="true" aria-describedby="field-email-error" />
    <Field.Error id="field-email-error">Enter a full email address.</Field.Error>
  </Field.Field>
</Field.Group>
