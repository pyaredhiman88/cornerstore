import Button from "../components/ui/Button";
import Field from "../components/ui/Field";
import Badge from "../components/ui/Badge";
import Card from "../components/ui/Card";
import Skeleton from "../components/ui/Skeleton";
import usePageTitle from "../hooks/usePageTitle";

function StyleGuidePage() {
    usePageTitle("Style guide");
    return (
        <>
            <h2>Style guide</h2>
            <h3>Buttons</h3>
            <div className="flex flex-wrap gap-3">
                <Button>Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="danger">Danger</Button>
                <Button disabled>Disabled</Button>
                <Button loading>Primary</Button>
            </div>
            <h3>Fields</h3>
            <Field label="Email" name="good" value="asha@example.com" onChange={() => {}} />
            <Field label="Email" name="bad" value="asha" error="Please enter a valid email." onChange={() => {}} />
            <h3>Badges</h3>
            <div className="flex gap-3">
                <Badge tone="sale">Sale</Badge>
                <Badge>New</Badge>
            </div>
            <h3>Card and skeleton</h3>
            <div className="grid grid-cols-2 gap-4">
                <Card>A card holds whatever goes inside it.</Card>
                <Skeleton className="h-24" />
            </div>
        </>
    );
}

export default StyleGuidePage;
