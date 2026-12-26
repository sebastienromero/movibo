async function ratingsRequest(path, options) {
    const response = await fetch('/api/bici/' + path, options);
    if (!response.ok) throw new Error('Ratings API ' + response.status);
    return response.json();
}
export const createRating = rating => ratingsRequest('ratings', {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(rating)
});
export const getSegmentAverages = () => ratingsRequest('averages');
export const getApprovedSegmentComments = id => ratingsRequest('comments?id=' + encodeURIComponent(id));
