<script lang="ts">
  import { Button } from "@nymveil/ui/button";
  import * as Card from "@nymveil/ui/card";
  import { Input } from "@nymveil/ui/input";
  import { Label } from "@nymveil/ui/label";
</script>

<Card.Root class="w-full max-w-md">
  <Card.Header>
    <Card.Title>Profile</Card.Title>
    <Card.Description>How other people see you.</Card.Description>
  </Card.Header>
  <Card.Content class="grid gap-1.5">
    <Label for="card-name">Name</Label>
    <Input id="card-name" value="Ali" />
  </Card.Content>
  <Card.Footer>
    <Button size="sm">Save</Button>
  </Card.Footer>
</Card.Root>
